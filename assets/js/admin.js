(() => {
 const cfg=window.VK_CONFIG||{}, ready=Boolean(cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY&&window.supabase);
 const client=ready?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
 const $=s=>document.querySelector(s), login=$("#loginPanel"), dash=$("#dashboard");
 function showSession(session){login.classList.toggle("hidden",!!session);dash.classList.toggle("hidden",!session);}
 async function refresh(){if(!client)return;for(const [table,id] of [["videos","#baseCount"],["strategies","#strategyCount"],["hub_articles","#hubCount"]]){const {count,error}=await client.from(table).select("*",{count:"exact",head:true});$(id).textContent=error?"—":count;}}
 if(client){client.auth.getSession().then(({data})=>{showSession(data.session);if(data.session)refresh();});}
 $("#loginForm").addEventListener("submit",async e=>{e.preventDefault();$("#loginError").textContent="";if(!client){$("#loginError").textContent="Supabase is not configured yet. We will connect it in the next stage.";return;}const {error}=await client.auth.signInWithPassword({email:$("#email").value,password:$("#password").value});if(error){$("#loginError").textContent=error.message;return;}showSession(true);refresh();});
 $("#logout").addEventListener("click",async()=>{if(client)await client.auth.signOut();showSession(false);});
})();