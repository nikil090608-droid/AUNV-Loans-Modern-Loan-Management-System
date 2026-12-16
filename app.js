const $ = (id) => document.getElementById(id);
const STORE_KEY = "aunv-loans-v1";
let loans = loadLoans();
let payments = JSON.parse(localStorage.getItem("aunv-payments-v1") || "[]");
let currentView = "overview";
let toastTimer;
function loadLoans(){try{return JSON.parse(localStorage.getItem(STORE_KEY)||"[]")}catch{return []}}
function persist(){localStorage.setItem(STORE_KEY,JSON.stringify(loans));localStorage.setItem("aunv-payments-v1",JSON.stringify(payments))}
function money(n){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(n)||0)}
function dateLabel(v){if(!v)return "—";return new Date(v+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}
function localDateString(date){if(!date){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const part=type=>parts.find(p=>p.type===type)?.value||"";return `${part("year")}-${part("month")}-${part("day")}`}const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,"0"),d=String(date.getDate()).padStart(2,"0");return `${y}-${m}-${d}`}
function addMonths(date,months){const d=new Date(date+"T00:00:00");const day=d.getDate();d.setMonth(d.getMonth()+Number(months));if(d.getDate()<day)d.setDate(0);return localDateString(d)}
function monthsBetweenCeil(start,end){const a=new Date(start+"T00:00:00"),b=new Date(end+"T00:00:00");if(isNaN(a)||isNaN(b)||b<=a)return 1;let months=(b.getFullYear()-a.getFullYear())*12+(b.getMonth()-a.getMonth());if(b.getDate()>a.getDate())months++;return Math.max(1,months)}
function interestFor(loan){if(loan.interestType==="flat")return loan.principal*loan.rate/100;const months=loan.startDate&&loan.dueDate?monthsBetweenCeil(loan.startDate,loan.dueDate):(Number(loan.duration)||1);return loan.principal*loan.rate/100*months}
function monthlyInterestForMonth(loan,monthKey){const startMonth=(loan.startDate||"").slice(0,7),dueMonth=(loan.dueDate||loan.startDate||"").slice(0,7);if(!startMonth||!dueMonth||monthKey<startMonth||monthKey>dueMonth)return 0;return (Number(loan.principal)||0)*(Number(loan.rate)||0)/100}
function totalDue(loan){return loan.principal+interestFor(loan)}
function paidFor(loan){return payments.filter(p=>p.loanId===loan.id).reduce((s,p)=>s+p.amount,0)}
function balance(loan){return Math.max(0,totalDue(loan)-paidFor(loan))}
function activeLoans(){return loans.filter(l=>l.status!=="closed")}
function isOverdue(loan){return loan.status!=="closed"&&loan.dueDate&&loan.dueDate<new Date().toISOString().slice(0,10)}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600)}
function escapeHTML(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){
 const active=activeLoans(), closed=loans.filter(l=>l.status==="closed");
 $("totalLent").textContent=money(active.reduce((s,l)=>s+l.principal,0));
 $("outstanding").textContent=money(active.reduce((s,l)=>s+balance(l),0));
 const now=new Date(),monthKey=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0"); $("monthlyInterest").textContent=money(active.reduce((sum,l)=>sum+monthlyInterestForMonth(l,monthKey),0)); $("outstandingInterest").textContent=money(active.reduce((s,l)=>s+Math.max(0,interestFor(l)-payments.filter(p=>p.loanId===l.id).reduce((sum,p)=>sum+(p.interestPart||0),0)),0));
 $("activeCount").textContent=active.length;$("closedCount").textContent=closed.length+" closed loans";
 renderChart();renderStatus();renderLoans();renderPayments();
}
function renderChart(){
 const now=new Date(),months=[];
 for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);months.push({key:d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"),label:d.toLocaleDateString("en-IN",{month:"short",year:"2-digit"})})}
 const values=months.map(m=>({ ...m, amount:activeLoans().reduce((sum,l)=>sum+monthlyInterestForMonth(l,m.key),0)}));
 const max=Math.max(1,...values.map(v=>v.amount));
 $("barChart").innerHTML=values.map(v=>'<div class="bar-group"><div class="bar-pair"><div class="bar" style="height:'+Math.max(2,v.amount/max*100)+'%"></div></div><span class="bar-label">'+money(v.amount)+'</span><span class="bar-label">'+v.label+'</span></div>').join("");
}
function renderStatus(){
 const a=activeLoans().length,c=loans.length-a,all=Math.max(1,loans.length);
 $("statusSummary").innerHTML=[["Active loans",a,""],["Closed loans",c,"green-bar"],["Total records",loans.length,"gray-bar"]].map(([label,n,cls])=>'<div><div class="status-line"><span>'+label+'</span><span>'+n+'</span></div><div class="progress '+cls+'"><i style="width:'+(n/all*100)+'%"></i></div></div>').join("");
}
function renderLoans(){
 const q=$("searchInput").value.toLowerCase(),filter=$("statusFilter").value;
 let list=[...loans].filter(l=>(currentView==="active"?l.status!=="closed":currentView==="closed"?l.status==="closed":true)).filter(l=>filter==="all"||l.status===filter).filter(l=>(l.borrower+" "+l.phone+" "+l.id).toLowerCase().includes(q));
 // Show the nearest due dates first; loans without a due date stay at the bottom.
 list.sort((a,b)=>{
  const da=a.dueDate||"9999-12-31",db=b.dueDate||"9999-12-31";
  return da.localeCompare(db);
 });
 if(currentView==="overview")list=list.slice(0,6);
 $("loanRows").innerHTML=list.map(l=>{const overdue=isOverdue(l);return '<tr class="'+(overdue?"overdue-row":"")+'"><td><div class="borrower-cell"><div class="borrower-avatar">'+escapeHTML(l.borrower.trim().charAt(0).toUpperCase())+'</div><div><div class="borrower-name">'+escapeHTML(l.borrower)+'</div><div class="borrower-id">#'+escapeHTML(l.id.slice(-7))+(l.deposit?' · Deposit: '+escapeHTML(l.deposit):"")+(l.documentScreenshot?' · <button class="mini-btn" data-loan-image="'+l.id+'" type="button">View attachment ↗</button>':"")+'</div></div></div></td><td class="money">'+money(l.principal)+'</td><td>'+money(interestFor(l))+'</td><td class="money">'+money(balance(l))+'</td><td class="'+(overdue?"overdue-date":"")+'">'+dateLabel(l.dueDate)+(overdue?" · OVERDUE":"")+'</td><td><span class="status-pill '+(overdue?"overdue":l.status)+'">'+(overdue?"Overdue":l.status==="closed"?"Closed":"Active")+'</span></td><td><div class="row-actions">'+(l.status==="closed"?'<button class="mini-btn" data-action="viewClosed" data-id="'+l.id+'" title="View closed loan details">View details</button><button class="mini-btn delete-closed-btn" data-action="deleteClosed" data-id="'+l.id+'" title="Delete closed loan">Delete</button>':'<button class="mini-btn" data-action="payment" data-id="'+l.id+'" title="Record payment">＋ Pay</button><button class="mini-btn" data-action="extend" data-id="'+l.id+'" title="Extend loan">↗</button><button class="mini-btn" data-action="edit" data-id="'+l.id+'" title="Edit loan">Edit</button><button class="mini-btn" data-action="more" data-id="'+l.id+'" title="More actions">•••</button>')+'</div></td></tr>'}).join("");
 $("emptyLoans").hidden=list.length>0;
}
function renderPayments(){
 const rows=[...payments].reverse();$("paymentRows").innerHTML=rows.map(p=>{const l=loans.find(x=>x.id===p.loanId);return '<tr><td>'+dateLabel(p.date)+'</td><td>'+escapeHTML(l?.borrower||"Deleted loan")+'</td><td>#'+escapeHTML(p.loanId.slice(-7))+'</td><td class="money">'+money(p.amount)+'</td><td>'+escapeHTML(p.note||"—")+'</td><td>'+(p.screenshot?'<button class="mini-btn" data-payment-image="'+p.id+'">View receipt ↗</button>':"—")+'</td></tr>'}).join("");$("emptyPayments").hidden=rows.length>0;
}
function setView(view){
 currentView=view;document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 const names={overview:"Overview",loans:"All loans",active:"Active loans",closed:"Closed loans",payments:"Payments",reports:"Reports"};
 $("crumb").textContent=names[view];$("pageTitle").textContent=names[view];$("pageSub").textContent=({overview:"A clear picture of your lending activity.",loans:"Manage every loan in your portfolio.",active:"Keep track of loans that are still open.",closed:"Your completed loan records.",payments:"Review all collections recorded so far.",reports:"Export and review your lending records."})[view];
 $("overviewPanels").hidden=!["overview","loans","active","closed"].includes(view);$("loanPanel").hidden=["payments","reports"].includes(view);$("paymentsPanel").hidden=view!=="payments";$("reportsPanel").hidden=view!=="reports";$("stats").hidden=view==="reports";
 $("tableTitle").textContent=view==="overview"?"Recent loans":names[view];$("tableSub").textContent=view==="overview"?"Your latest loan records":"Search and manage your loan records";$("searchInput").value="";$("statusFilter").value="all";renderLoans();$("sidebar").classList.remove("open");
}
function openLoanModal(loan){
 $("loanForm").reset();$("loanCamera").value="";$("loanScreenshot").value="";$("loanId").value=loan?.id||"";$("loanScreenshotPreview").hidden=true;$("loanScreenshotPreview").innerHTML="";$("modalTitle").textContent=loan?"Edit loan":"Add new loan";
 const today=localDateString();$("borrower").value=loan?.borrower||"";$("phone").value=loan?.phone||"";$("deposit").value=loan?.deposit??"";$("principal").value=loan?.principal??"";$("rate").value=loan?.rate??2;$("startDate").value=loan?.startDate||today;$("dueDate").min=$("startDate").value;$("dueDate").value=loan?.dueDate||addMonths($("startDate").value,loan?.duration||1);$("notes").value=loan?.notes||"";
 updateEstimate();if(loan?.documentScreenshot){$("loanScreenshotPreview").innerHTML='<img alt="Loan document preview" src="'+loan.documentScreenshot+'"><span>Existing attachment · upload a new file to replace it</span>';$("loanScreenshotPreview").hidden=false}$("modalBackdrop").hidden=false;$("borrower").focus();
}
function updateEstimate(){const p=Number($("principal").value)||0,r=Number($("rate").value)||0,start=$("startDate").value,due=$("dueDate").value;const months=start&&due&&due>start?monthsBetweenCeil(start,due):1;const i=p*r/100*months;$("estimate").textContent="Estimated interest: "+money(i)+" · Total due: "+money(p+i)+" · "+months+" month(s)"}
function closeModal(){$("modalBackdrop").hidden=true}
function handleLoanAttachmentChange(input){const file=input.files[0],preview=$("loanScreenshotPreview");if(!file)return;if(file.size>3*1024*1024){input.value="";toast("Attachment must be 3 MB or smaller");return}if(!["image/jpeg","image/png","image/webp"].includes(file.type)){input.value="";toast("Please select a JPG, PNG or WEBP image");return}if(input.id==="loanCamera")$("loanScreenshot").value="";else $("loanCamera").value="";const reader=new FileReader();reader.onload=()=>{preview.innerHTML='<img alt="Loan document preview" src="'+reader.result+'"><span>'+escapeHTML(file.name)+'</span>';preview.hidden=false};reader.readAsDataURL(file)}
$("loanScreenshot").addEventListener("change",()=>handleLoanAttachmentChange($("loanScreenshot")));
$("loanCamera").addEventListener("change",()=>handleLoanAttachmentChange($("loanCamera")));
$("loanForm").addEventListener("submit",async e=>{e.preventDefault();const id=$("loanId").value;const existing=id?loans.find(l=>l.id===id):null;const file=$("loanCamera").files[0]||$("loanScreenshot").files[0];let documentScreenshot=existing?.documentScreenshot||null;if(file){if(file.size>3*1024*1024){toast("Attachment must be 3 MB or smaller");return}if(!["image/jpeg","image/png","image/webp"].includes(file.type)){toast("Please upload a JPG, PNG or WEBP image");return}documentScreenshot=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(file)});if(!documentScreenshot){toast("Could not read attachment. Please try again.");return}}const startDate=$("startDate").value,dueDate=$("dueDate").value;if(!dueDate||dueDate<=startDate){toast("Due date must be after the start date");return}const loan={id:id||("LN"+Date.now()),documentScreenshot,borrower:$("borrower").value.trim(),phone:$("phone").value.trim(),deposit:$("deposit").value.trim(),principal:Number($("principal").value),rate:Number($("rate").value),interestType:"monthly",startDate,duration:monthsBetweenCeil(startDate,dueDate),dueDate,notes:$("notes").value.trim(),status:id?(loans.find(l=>l.id===id)?.status||"active"):"active"};if(id)loans=loans.map(l=>l.id===id?loan:l);else loans.push(loan);persist();closeModal();render();toast(id?"Loan updated":"Loan created successfully")});
["principal","rate","startDate","dueDate"].forEach(id=>{const handleDateChange=()=>{if(id==="startDate"){$("dueDate").min=$( "startDate").value;$("dueDate").value=addMonths($("startDate").value,1)}updateEstimate()};$(id).addEventListener("input",handleDateChange);$(id).addEventListener("change",handleDateChange)});
function openAction(type,loan){
 $("actionForm").dataset.type=type;$("actionLoanId").value=loan.id;
 const cfg={
 payment:{title:"Record a payment",button:"Save payment",fields:'<label>Payment amount (₹)<input id="payAmount" type="number" min="0.01" step="0.01" max="'+balance(loan)+'" required placeholder="Amount received"></label><label>Payment date<input id="payDate" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label>Note / reference<input id="payNote" placeholder="Optional reference"></label>'},
 extend:{title:"Extend loan duration",button:"Apply extension",fields:'<p style="font-size:11px;color:#7c879b;line-height:1.6">Current due date: <b>'+dateLabel(loan.dueDate)+'</b><br>Choose how many months to extend. Interest is recalculated using the new duration.</p><label>Additional months<input id="extraMonths" type="number" min="1" max="120" value="1" required></label>'},
 more:{title:"Loan options",button:"Close loan",fields:'<p style="font-size:11px;color:#7c879b;line-height:1.6">Outstanding balance: <b>'+money(balance(loan))+'</b></p><label>Choose action<select id="moreAction"><option value="close">Mark as closed</option><option value="reopen">Reopen loan</option><option value="delete">Delete loan and its payment history</option></select></label>'}
 };
 const c=cfg[type];$("actionTitle").textContent=c.title;$("actionSubmit").textContent=c.button;$("actionFields").innerHTML=c.fields;if(type==="payment"){$("actionFields").insertAdjacentHTML("beforeend",'<label class="upload-label">Payment screenshot / receipt <span class="upload-hint">Optional · JPG, PNG or WEBP · up to 3 MB</span><input id="payScreenshot" type="file" accept="image/png,image/jpeg,image/webp"></label><div id="receiptPreview" class="receipt-preview" hidden></div>');$("payScreenshot").addEventListener("change",()=>{const file=$("payScreenshot").files[0],preview=$("receiptPreview");if(!file){preview.hidden=true;return}if(file.size>3*1024*1024){$("payScreenshot").value="";toast("Screenshot must be 3 MB or smaller");return}const reader=new FileReader();reader.onload=()=>{preview.innerHTML='<img alt="Payment screenshot preview" src="'+reader.result+'"><span>'+escapeHTML(file.name)+'</span>';preview.hidden=false};reader.readAsDataURL(file)})}$("actionBackdrop").hidden=false;
}
$("actionForm").addEventListener("submit",async e=>{e.preventDefault();const type=e.currentTarget.dataset.type,id=$("actionLoanId").value,loan=loans.find(l=>l.id===id);if(!loan)return;
 if(type==="payment"){
  const amount=Number($("payAmount").value);
  if(amount>balance(loan)+.001){toast("Payment exceeds outstanding balance");return}
  const file=$("payScreenshot")?.files?.[0];let screenshot=null;
  if(file){
   if(file.size>3*1024*1024){toast("Screenshot must be 3 MB or smaller");return}
   if(!["image/jpeg","image/png","image/webp"].includes(file.type)){toast("Please upload a JPG, PNG or WEBP image");return}
   screenshot=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(file)});
   if(!screenshot){toast("Could not read screenshot. Please try again.");return}
  }
  const interestRemaining=Math.max(0,interestFor(loan)-payments.filter(p=>p.loanId===id).reduce((s,p)=>s+(p.interestPart||0),0));
  payments.push({id:"P"+Date.now(),loanId:id,amount,date:$("payDate").value,note:$("payNote").value.trim(),interestPart:Math.min(amount,interestRemaining),screenshot});
  if(balance(loan)-amount<.01)loan.status="closed";
  toast(screenshot?"Payment and screenshot saved":"Payment recorded")
 }
 if(type==="extend"){const extra=Number($("extraMonths").value);loan.dueDate=addMonths(loan.dueDate,extra);loan.duration=monthsBetweenCeil(loan.startDate,loan.dueDate);toast("Loan extended by "+extra+" month(s)")}
 if(type==="more"){const action=$("moreAction").value;if(action==="delete"){loans=loans.filter(l=>l.id!==id);payments=payments.filter(p=>p.loanId!==id);toast("Loan deleted")}else{loan.status=action==="close"?"closed":"active";toast(action==="close"?"Loan marked as closed":"Loan reopened")}}
 persist();$("actionBackdrop").hidden=true;render();
});
function csvEscape(v){return '"'+String(v??"").replace(/"/g,'""')+'"'}
function downloadCSV(name,headers,rows){const content=[headers,...rows].map(row=>row.map(csvEscape).join(",")).join("\r\n");const blob=new Blob(["\ufeff"+content],{type:"text/csv;charset=utf-8;"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);toast("CSV report downloaded")}
function exportLoans(){downloadCSV("aunv-loan-register.csv",["Loan ID","Borrower","Phone","Deposit item","Principal","Interest rate %","Interest type","Duration months","Interest due","Total due","Paid","Outstanding","Start date","Due date","Status","Notes"],loans.map(l=>[l.id,l.borrower,l.phone,l.deposit||"",l.principal,l.rate,l.interestType,l.duration,interestFor(l),totalDue(l),paidFor(l),balance(l),l.startDate,l.dueDate,l.status,l.notes]))}
function exportPayments(){downloadCSV("aunv-payment-register.csv",["Payment ID","Loan ID","Borrower","Date","Amount","Interest portion","Note","Screenshot attached"],payments.map(p=>[p.id,p.loanId,loans.find(l=>l.id===p.loanId)?.borrower||"",p.date,p.amount,p.interestPart,p.note,p.screenshot?"Yes":"No"]))}
$("paymentRows").addEventListener("click",e=>{const b=e.target.closest("[data-payment-image]");if(!b)return;const p=payments.find(x=>x.id===b.dataset.paymentImage);if(p?.screenshot){const w=window.open();if(w){w.document.write('<title>Payment receipt</title><img src="'+p.screenshot+'" style="max-width:100%;height:auto;display:block;margin:24px auto">');w.document.close()}else toast("Allow pop-ups to view the receipt")}});document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
$("addTop").onclick=$("addHeading").onclick=()=>openLoanModal();$("closeModal").onclick=$("cancelModal").onclick=closeModal;
$("closeAction").onclick=$("cancelAction").onclick=()=>{$("actionBackdrop").hidden=true;$("actionSubmit").hidden=false};
$("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))closeModal()});
$("actionBackdrop").addEventListener("click",e=>{if(e.target===$("actionBackdrop"))$("actionBackdrop").hidden=true});
$("loanRows").addEventListener("click",e=>{const b=e.target.closest("[data-action],[data-loan-image]");if(!b)return;if(b.dataset.loanImage){const l=loans.find(x=>x.id===b.dataset.loanImage);if(l?.documentScreenshot){const w=window.open();if(w){w.document.write('<title>Loan document</title><img src="'+l.documentScreenshot+'" style="max-width:100%;height:auto;display:block;margin:24px auto">');w.document.close()}else toast("Allow pop-ups to view the attachment")}return}const loan=loans.find(l=>l.id===b.dataset.id);if(!loan)return;if(b.dataset.action==="viewClosed"){ $("actionTitle").textContent="Closed loan details"; $("actionFields").innerHTML='<div class="closed-loan-details"><p><strong>Customer:</strong> '+escapeHTML(loan.borrower)+'</p><p><strong>Phone:</strong> '+escapeHTML(loan.phone||"—")+'</p><p><strong>Principal:</strong> '+money(loan.principal)+'</p><p><strong>Monthly interest rate:</strong> '+escapeHTML(loan.rate)+'%</p><p><strong>Start date:</strong> '+dateLabel(loan.startDate)+'</p><p><strong>Due date:</strong> '+dateLabel(loan.dueDate)+'</p><p><strong>Interest:</strong> '+money(interestFor(loan))+'</p><p><strong>Total due:</strong> '+money(totalDue(loan))+'</p><p><strong>Deposit:</strong> '+escapeHTML(loan.deposit||"—")+'</p><p><strong>Notes:</strong> '+escapeHTML(loan.notes||"—")+'</p>'+(loan.documentScreenshot?'<p><button type="button" class="mini-btn" data-loan-image="'+loan.id+'">View uploaded loan screenshot ↗</button></p>':"")+'</div>'; $("actionSubmit").hidden=true; $("actionBackdrop").hidden=false; return;} if(b.dataset.action==="deleteClosed"){if(loan.status!=="closed"){toast("Only closed loans can be deleted here");return}if(!window.confirm("Delete this closed loan and its payment history permanently?"))return;loans=loans.filter(x=>x.id!==loan.id);payments=payments.filter(p=>p.loanId!==loan.id);persist();render();toast("Closed loan deleted");return}if(b.dataset.action==="edit")openLoanModal(loan);else openAction(b.dataset.action,loan)});
$("actionFields").addEventListener("click",e=>{const b=e.target.closest("[data-loan-image]");if(!b)return;const loan=loans.find(l=>l.id===b.dataset.loanImage);if(!loan?.documentScreenshot){toast("No loan screenshot was uploaded for this loan");return}const w=window.open();if(w){w.document.write('<title>Loan screenshot</title><img alt="Uploaded loan screenshot" src="'+loan.documentScreenshot+'" style="max-width:100%;height:auto;display:block;margin:24px auto">');w.document.close()}else toast("Allow pop-ups to view the loan screenshot")});
$("searchInput").addEventListener("input",renderLoans);$("statusFilter").addEventListener("change",renderLoans);
$("exportBtn").onclick=$("exportTop").onclick=$("reportLoans").onclick=exportLoans;$("reportPayments").onclick=exportPayments;
$("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
$("today").textContent=new Date().toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"});$("year").textContent=new Date().getFullYear();
render();setView("overview");


/* Basic convenience lock and local password settings. */
(function setupBasicAppLock(){
 const DEFAULT_HASH="88bc475ec9844d05a8a7c7f132cbcbf3ccffce77c465551f7a36ec0e5df24f6b";
 const PASSWORD_KEY="aunv-login-password-hash";
 const lock=document.getElementById("appLock"),form=document.getElementById("loginForm");
 const error=document.getElementById("lockError"),shell=document.querySelector(".app-shell");
 const passwordBackdrop=document.getElementById("passwordBackdrop");
 const passwordForm=document.getElementById("passwordForm");
 const passwordError=document.getElementById("passwordError");
 if(!lock||!form||!shell)return;
 const hashPassword=async value=>{
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 };
 const currentHash=()=>localStorage.getItem(PASSWORD_KEY)||DEFAULT_HASH;
 shell.style.visibility="hidden";
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  const username=document.getElementById("lockUsername").value.trim();
  const password=document.getElementById("lockPassword").value;
  const hash=await hashPassword(password);
  if(username==="varshuamma"&&hash===currentHash()){
   error.hidden=true;lock.hidden=true;shell.style.visibility="visible";
   document.getElementById("lockPassword").value="";
  }else{error.hidden=false;document.getElementById("lockPassword").value="";document.getElementById("lockPassword").focus()}
 });
 document.getElementById("lockNow")?.addEventListener("click",()=>{
  shell.style.visibility="hidden";lock.hidden=false;form.reset();error.hidden=true;
  document.getElementById("lockUsername").focus();
 });
 const closePassword=()=>{
  if(passwordBackdrop)passwordBackdrop.hidden=true;
  passwordForm?.reset();
  if(passwordError){passwordError.hidden=true;passwordError.textContent=""}
 };
 document.getElementById("changePasswordBtn")?.addEventListener("click",()=>{
  if(passwordBackdrop)passwordBackdrop.hidden=false;
  document.getElementById("currentPassword")?.focus();
 });
 document.getElementById("closePasswordModal")?.addEventListener("click",closePassword);
 document.getElementById("cancelPassword")?.addEventListener("click",closePassword);
 passwordBackdrop?.addEventListener("click",event=>{if(event.target===passwordBackdrop)closePassword()});
 passwordForm?.addEventListener("submit",async event=>{
  event.preventDefault();
  const current=document.getElementById("currentPassword").value;
  const next=document.getElementById("newPassword").value;
  const confirm=document.getElementById("confirmPassword").value;
  const showError=message=>{passwordError.textContent=message;passwordError.hidden=false};
  if(await hashPassword(current)!==currentHash()){showError("Current password is incorrect.");return}
  if(next.length<4){showError("New password must be at least 4 characters.");return}
  if(next!==confirm){showError("New password and confirmation do not match.");return}
  if(next===current){showError("Choose a password different from your current password.");return}
  localStorage.setItem(PASSWORD_KEY,await hashPassword(next));
  closePassword();
  toast("Password changed successfully. Use the new password next time you log in.");
 });
})();
