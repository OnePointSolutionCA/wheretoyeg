/**
 * Microsoft Clarity (heatmaps and visit recordings). Off while SITE.clarityId is empty.
 *
 * Downloads on the first touch, scroll or key, or 3.5 s after the page has loaded, so it never competes with the page.
 * Never runs on pages Google may not index (search results, thin listings, form results), on sign in, owner, staff
 * and card pages, or when the address holds something typed. Forms carry data-clarity-mask in their own markup.
 *
 * Clicks between pages do not reload this site, and Clarity restarts by itself on every new address. So this stops
 * it just before the address changes and starts it again only once the new page is there and allowed.
 * Back and Forward change the address first, so the old one is put back for the instant it takes to stop.
 * Clarity also sends the page a visitor came from, so it stays off when that address holds something typed.
 * After 10 quiet minutes Clarity sleeps and wakes by itself on the next move; that case is ended here too.
 */
const PRIVATE = "^/(search|get-listed/result|login|owner|auth|claim|listing|dashboard|admin|staff|join|card|cards|c|s|rewards)(/|$)";

export function clarityScript(id: string): string {
  if (!/^[a-z0-9]+$/i.test(id)) throw new Error("SITE.clarityId must be the plain project id");
  return `(function(){
var w=window,d=document,l=location,stub,armed,off,on,timer,put=history.replaceState,at=l.href,last=l.pathname+l.search,typed=/[?&](q|name|email|phone)=/i;
function ok(){return !new RegExp(${JSON.stringify(PRIVATE)}).test(l.pathname)&&!typed.test(l.search)&&!typed.test(d.referrer)&&!d.querySelector('meta[name="robots"][content*="noindex"]')}
function go(){
if(!armed||off||!ok())return;
on=true;
if(stub){w.clarity('start',{});return}
stub=w.clarity=function(){(stub.q=stub.q||[]).push(arguments)};
var s=d.createElement('script');s.async=true;s.src='https://www.clarity.ms/tag/${id}';d.head.appendChild(s);
}
function leave(){
clearTimeout(timer);
if(stub&&!off){
if(w.clarity===stub){stub.v='off';off=true}
else if(on){w.clarity('start',{});w.clarity('stop')}
}
on=false;
timer=setTimeout(go,700);
}
['pushState','replaceState'].forEach(function(m){var o=history[m];history[m]=function(s,t,u){
if(u!=null){try{var a=new URL(u,l.href),n=a.pathname+a.search;if(n!==last){last=n;leave()}at=a.href}catch(e){}}
return o.apply(this,arguments)}});
addEventListener('popstate',function(){
var n=l.pathname+l.search,now=l.href,old=at;at=now;if(n===last)return;last=n;
if(!on){leave();return}
var s=history.state;
try{put.call(history,s,'',old);leave()}finally{put.call(history,s,'',now)}
},true);
function arm(){if(armed)return;armed=true;go()}
['pointerdown','keydown','touchstart','scroll'].forEach(function(e){addEventListener(e,arm,{once:true,passive:true})});
function wait(){setTimeout(arm,3500)}
if(d.readyState==='complete')wait();else addEventListener('load',wait);
})();`;
}
