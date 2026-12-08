export type AutosaveStatus={kind:'idle'|'pending'|'saving'|'saved'|'error';message:string};
type SaveResult={success?:boolean;updatedAt?:string;message?:string};
export function createActionPlanAutosave(options:{
  version:string;result:string;
  save:(version:string,patch:Record<string,string>)=>Promise<SaveResult>;
  onStatus:(status:AutosaveStatus)=>void;
  onSaved:(result:string,version:string)=>void;
  delay?:number;
}) {
  let version=options.version;
  let savedResult=options.result;
  const changes:Record<string,string>={};
  let timer:ReturnType<typeof setTimeout>|undefined;
  let running:Promise<void>|null=null;
  let disposed=false;
  const notify=(status:AutosaveStatus)=>{if(!disposed)options.onStatus(status);};
  async function drain() {
    while(Object.keys(changes).length) {
      const sent={...changes};
      notify({kind:'saving',message:'自動保存中…'});
      try {
        const result=await options.save(version,sent);
        if(!result.success||!result.updatedAt) throw new Error(result.message||'保存できませんでした。入力内容は保持しています。');
        version=result.updatedAt;
        if(Object.hasOwn(sent,'boardResult'))savedResult=sent.boardResult;
        for(const key of Object.keys(sent)) if(changes[key]===sent[key])delete changes[key];
        if(!disposed)options.onSaved(savedResult,version);
      } catch(error) {
        if(timer)clearTimeout(timer);
        notify({kind:'error',message:error instanceof Error?error.message:'保存できませんでした。入力内容は保持しています。'});
        return;
      }
    }
    notify({kind:'saved',message:'自動保存済み'});
  }
  function flush():Promise<void> {
    if(timer)clearTimeout(timer);
    if(running)return running;
    if(!Object.keys(changes).length)return Promise.resolve();
    running=drain().finally(()=>{running=null;});
    return running;
  }
  return {
    edit(key:string,value:string) {
      changes[key]=value;
      if(timer)clearTimeout(timer);
      if(!running)notify({kind:'pending',message:'保存待ち…'});
      timer=setTimeout(()=>{void flush();},options.delay??650);
    },
    flush,
    hasPending:()=>Object.keys(changes).length>0,
    dispose(){disposed=true;if(timer)clearTimeout(timer);},
  };
}
