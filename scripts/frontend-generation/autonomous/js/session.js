(() => {
  "use strict";
  const storageKey="astra.autonomous.1";
  const fixtures=[
    {id:"51",name:"Эхо",label:"Новичок",role:"pilot",scenario:"starter"},
    {id:"52",name:"Арктур",label:"Опытный пилот",role:"pilot",scenario:"parallel"},
    {id:"53",name:"Вега",label:"Участник корпорации",role:"member",scenario:"trader"},
    {id:"54",name:"Сага",label:"Владелец корпорации",role:"owner",scenario:"trader"},
    {id:"55",name:"Мира",label:"Модератор",role:"moderator",scenario:"scout"},
    {id:"56",name:"Спектр",label:"Администратор",role:"admin",scenario:"parallel"},
  ];
  const sessionLength=8*60*60*1000;
  const blank=()=>({version:1,revision:0,session:null,accounts:{},saves:{},shared:{}});
  function read(){
    const raw=localStorage.getItem(storageKey);
    if(!raw)return blank();
    const data=JSON.parse(raw);
    if(data.version!==1)throw Error("Версия сохранения устарела");
    return data;
  }
  let record=read();
  function ensureCurrent(){
    if(read().revision!==record.revision)throw Error("Сохранение изменилось в другой вкладке. Обновите страницу.");
  }
  function commit(){
    ensureCurrent();
    const next={...record,revision:record.revision+1};
    localStorage.setItem(storageKey,JSON.stringify(next));
    record=next;
  }
  const accounts=()=>[...fixtures,...Object.values(record.accounts)];
  const active=()=>record.session?.expires>Date.now()?accounts().find(entry=>entry.id===record.session.id):null;
  function unlock(id){
    const account=accounts().find(entry=>entry.id===id);
    if(!account)throw Error("Пилот не найден");
    record.session={id,expires:Date.now()+sessionLength};
    commit();
    return account;
  }
  const digest=async (salt,password)=>{
    const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(salt+":"+password));
    return [...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,"0")).join("");
  };
  async function register(name,password){
    name=name.trim().normalize("NFC");
    if(!/^[\p{L}\p{N} _-]{3,30}$/u.test(name))throw Error("Имя пилота должно содержать от 3 до 30 букв, цифр или пробелов");
    if(password.length<8||password.length>128)throw Error("Нужен вымышленный пароль длиной от 8 до 128 символов");
    if(accounts().some(a=>a.name.toLowerCase()===name.toLowerCase()))throw Error("Это имя пилота занято");
    const id=crypto.randomUUID(),hash=await digest(id,password);
    record.accounts[id]={id,name,hash,label:"Пилот",role:"pilot",scenario:"starter"};
    return unlock(id);
  }
  async function login(name,password){
    const account=Object.values(record.accounts).find(a=>a.name.toLowerCase()===name.trim().toLowerCase());
    if(!account||account.hash!==await digest(account.id,password))throw Error("Проверьте имя пилота и пароль");
    return unlock(account.id);
  }
  function persist(account,state,ui){
    record.saves[account.id]={state,ui};
    commit();
  }
  function logout(){
    record.session=null;
    commit();
  }
  function expire(){
    record.session={id:record.session.id,expires:Date.now()-1};
    commit();
  }
  const uuid=()=>crypto.randomUUID();
  const workspace=(name,shipId=0)=>({id:uuid(),name,shipId,modules:[]});
  function initialWorkspaces(){
    const item=workspace("Астра");
    return {default:item.id,active:item.id,items:[item]};
  }
  globalThis.AstraSession={fixtures,active,register,login,unlock,logout,expire,persist,
    ensureCurrent,data:id=>record.saves[id],shared:()=>record.shared,initialWorkspaces,workspace,uuid};
})();
