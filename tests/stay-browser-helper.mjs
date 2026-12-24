export async function browserPage(url, intercept) {
 const endpoint=await(await fetch((process.env.CHROME_CDP_URL||'http://127.0.0.1:9267')+'/json/version')).json();
 const ws=new WebSocket(endpoint.webSocketDebuggerUrl);await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
 let closing=false;let id=0;const calls=new Map(),errors=[];
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{calls.delete(key);reject(Error('CDP timeout '+method))},20000);calls.set(key,{resolve,reject,timer});ws.send(JSON.stringify({id:key,method,params,...(sessionId?{sessionId}:{})}))});
 ws.addEventListener('message',async event=>{const message=JSON.parse(event.data),pending=calls.get(message.id);if(pending){clearTimeout(pending.timer);calls.delete(message.id);message.error?pending.reject(Error(message.error.message)):pending.resolve(message.result)}
  if(closing)return;
  if(message.method==='Network.responseReceived'&&message.params.response.status>=400)errors.push({status:message.params.response.status,path:new URL(message.params.response.url).pathname});
  if(message.method==='Network.loadingFailed')errors.push({failed:message.params.errorText,type:message.params.type});
  if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
  if(message.method==='Page.javascriptDialogOpening')await send('Page.handleJavaScriptDialog',{accept:false},message.sessionId);
  if(message.method==='Fetch.requestPaused'){try {
   const {request,requestId}=message.params;const response=await intercept?.(request);
   if(response)await send('Fetch.fulfillRequest',{requestId,responseCode:response.status||200,responseHeaders:[{name:'Content-Type',value:response.type||'application/json'}],body:Buffer.from(response.body||'').toString('base64')},message.sessionId);
   else if(request.url.startsWith('https://res.cloudinary.com/synthetic/image/upload/'))await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/svg+xml'}],body:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900"><rect width="1200" height="900" fill="#d8c4b3"/><rect x="150" y="300" width="900" height="500" rx="30" fill="#7e6263"/><path d="M80 340L600 70l520 270" fill="#53675a"/><text x="600" y="620" text-anchor="middle" fill="white" font-size="60">Foto ficticia</text></svg>').toString('base64')},message.sessionId);
   else if(!request.url.startsWith(new URL(url).origin))await send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'},message.sessionId);
   else await send('Fetch.continueRequest',{requestId},message.sessionId);
   } catch(error) { if (!String(error).includes('Invalid InterceptionId')) throw error; }
  }
 });
 const {browserContextId}=await send('Target.createBrowserContext');
 const {targetId}=await send('Target.createTarget',{url:'about:blank',browserContextId});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 const command=(method,params)=>send(method,params,sessionId);
 await command('Page.enable');await command('Network.enable');await command('Runtime.enable');await command('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 const evaluate=async expression=>{const result=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value};
 const wait=async expression=>{for(let i=0;i<160;i++){if(await evaluate(expression))return;await new Promise(resolve=>setTimeout(resolve,150))}throw Error('Browser wait: '+expression)};
 await command('Page.navigate',{url});
 return {command,evaluate,wait,errors,close:async()=>{closing=true;await command('Fetch.disable');await send('Target.disposeBrowserContext',{browserContextId});for(const pending of calls.values()){clearTimeout(pending.timer);pending.resolve({})}calls.clear();ws.close()}};
}
