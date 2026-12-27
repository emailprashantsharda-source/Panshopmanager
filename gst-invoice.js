/* HisaabNow GST Invoice — first working product slice.
   Creates GST invoices with live tax split, preview, print/PDF and device-local drafts.
   Cloud persistence and subscription enforcement are deliberately not claimed here;
   they require a verified backend/rules integration. */
(function () {
  "use strict";
  if (window.HNGSTInvoice) return;
  var STATES = [
    ["01","Jammu & Kashmir"],["02","Himachal Pradesh"],["03","Punjab"],["04","Chandigarh"],["05","Uttarakhand"],["06","Haryana"],["07","Delhi"],["08","Rajasthan"],["09","Uttar Pradesh"],["10","Bihar"],["11","Sikkim"],["12","Arunachal Pradesh"],["13","Nagaland"],["14","Manipur"],["15","Mizoram"],["16","Tripura"],["17","Meghalaya"],["18","Assam"],["19","West Bengal"],["20","Jharkhand"],["21","Odisha"],["22","Chhattisgarh"],["23","Madhya Pradesh"],["24","Gujarat"],["26","Dadra & Nagar Haveli and Daman & Diu"],["27","Maharashtra"],["28","Andhra Pradesh (Old)"],["29","Karnataka"],["30","Goa"],["31","Lakshadweep"],["32","Kerala"],["33","Tamil Nadu"],["34","Puducherry"],["35","Andaman & Nicobar Islands"],["36","Telangana"],["37","Andhra Pradesh"],["38","Ladakh"]
  ];
  var root, items = [], records = [], current = null, seq = 1;
  var $ = function (id) { return root && root.querySelector("#" + id); };
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function money(n) { return "₹" + (Number(n) || 0).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2}); }
  function today() { var d=new Date(),m=("0"+(d.getMonth()+1)).slice(-2),day=("0"+d.getDate()).slice(-2);return d.getFullYear()+"-"+m+"-"+day; }
  function shop() { try { return window.MShop && MShop.getActive ? MShop.getActive() : (window.S || {}); } catch(e) { return window.S || {}; } }
  function shopId() { var s=shop(); return String(s.shopId || s.id || (window.kfAuth&&kfAuth.currentUser&&kfAuth.currentUser.uid) || "guest"); }
  function key() { return "hn_gst_invoices_v1_" + shopId(); }
  function load() { try { var x=JSON.parse(localStorage.getItem(key())||"[]");records=Array.isArray(x)?x:[]; } catch(e){records=[];} }
  function persist() { try { localStorage.setItem(key(),JSON.stringify(records));return true; } catch(e){return false;} }
  function stateOptions(selected) { return STATES.map(function(s){return '<option value="'+s[0]+'" '+(s[0]===selected?"selected":"")+'>'+esc(s[1])+'</option>';}).join(""); }
  function gstState(gstin) { var m=String(gstin||"").toUpperCase().match(/^(\d{2})/);return m?m[1]:""; }
  function validGSTIN(v) { return !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(v).toUpperCase()); }
  function round(n) { return Math.round((Number(n)+Number.EPSILON)*100)/100; }
  function calc() {
    var sellerState=$("seller-state").value, buyerState=$("buyer-state").value;
    var registered=!!$("seller-gstin").value.trim(), interstate=sellerState!==buyerState;
    var subtotal=0,tax=0,rows=[];
    items.forEach(function(it){var qty=Math.max(0,Number(it.qty)||0),rate=Math.max(0,Number(it.rate)||0),gst=registered?Math.max(0,Number(it.gst)||0):0,base=qty*rate,t=base*gst/100;
      subtotal+=base;tax+=t;rows.push({name:it.name,hsn:it.hsn,qty:qty,unit:it.unit,rate:rate,gst:gst,base:round(base),tax:round(t),cgst:!interstate?round(t/2):0,sgst:!interstate?round(t/2):0,igst:interstate?round(t):0,total:round(base+t)});});
    return {rows:rows,subtotal:round(subtotal),tax:round(tax),total:round(subtotal+tax),interstate:interstate,registered:registered};
  }
  function readForm() {
    var c=calc();return {id:current&&current.id||("gst_"+Date.now()),number:$("invoice-no").value.trim(),date:$("invoice-date").value,seller:{name:$("seller-name").value.trim(),phone:$("seller-phone").value.trim(),address:$("seller-address").value.trim(),gstin:$("seller-gstin").value.trim().toUpperCase(),state:$("seller-state").value},buyer:{name:$("buyer-name").value.trim(),phone:$("buyer-phone").value.trim(),address:$("buyer-address").value.trim(),gstin:$("buyer-gstin").value.trim().toUpperCase(),state:$("buyer-state").value},notes:$("invoice-notes").value.trim(),items:c.rows,subtotal:c.subtotal,tax:c.tax,total:c.total,interstate:c.interstate,registered:c.registered,status:"draft",updatedAt:Date.now()}; 
  }
  function seedItem() { return {name:"",hsn:"",qty:1,unit:"Nos",rate:0,gst:18}; }
  function renderItems() {
    $("gst-lines").innerHTML=items.map(function(it,i){return '<div class="gi-line" data-index="'+i+'"><div class="gi-line-top"><strong>Item '+(i+1)+'</strong><button type="button" class="gi-remove" data-remove="'+i+'">Remove</button></div><label>Description<input data-field="name" value="'+esc(it.name)+'" placeholder="Product or service"></label><div class="gi-grid"><label>HSN / SAC<input data-field="hsn" value="'+esc(it.hsn)+'" placeholder="HSN code"></label><label>Qty<input data-field="qty" type="number" min="0" step="0.01" value="'+esc(it.qty)+'"></label><label>Unit<input data-field="unit" value="'+esc(it.unit)+'"></label><label>Rate (₹)<input data-field="rate" type="number" min="0" step="0.01" value="'+esc(it.rate)+'"></label><label>GST %<select data-field="gst">'+[0,5,12,18,28].map(function(n){return '<option value="'+n+'" '+(Number(it.gst)===n?"selected":"")+'>'+n+'%</option>';}).join("")+'</select></label></div></div>';}).join("");
    root.querySelectorAll(".gi-line input,.gi-line select").forEach(function(el){el.addEventListener("input",function(){var line=el.closest(".gi-line"),i=Number(line.dataset.index);items[i][el.dataset.field]=el.type==="number"?Number(el.value):el.value;updateTotals();});});
    root.querySelectorAll("[data-remove]").forEach(function(b){b.addEventListener("click",function(){items.splice(Number(b.dataset.remove),1);if(!items.length)items=[seedItem()];renderItems();updateTotals();});});
    updateTotals();
  }
  function updateTotals() { var c=calc();$("gst-totals").innerHTML='<div><span>Taxable value</span><b>'+money(c.subtotal)+'</b></div><div><span>'+(c.interstate?"IGST":"CGST + SGST")+'</span><b>'+money(c.tax)+'</b></div><div class="gi-grand"><span>Total invoice value</span><b>'+money(c.total)+'</b></div>'; }
  function invoiceHTML(inv) {
    var st=STATES.filter(function(s){return s[0]===inv.seller.state})[0],bt=STATES.filter(function(s){return s[0]===inv.buyer.state})[0];
    var lines=inv.items.map(function(x,i){return '<tr><td>'+(i+1)+'</td><td>'+esc(x.name)+'</td><td>'+esc(x.hsn||"—")+'</td><td class="num">'+x.qty+' '+esc(x.unit)+'</td><td class="num">'+money(x.rate)+'</td><td class="num">'+x.gst+'%</td><td class="num">'+money(x.base)+'</td><td class="num">'+money(x.total)+'</td></tr>';}).join("");
    return '<article class="gi-paper"><div class="gi-paper-head"><div><h2>'+esc(inv.seller.name||"Your Business")+'</h2><p>'+esc(inv.seller.address).replace(/\n/g,"<br>")+'</p><p>Phone: '+esc(inv.seller.phone||"—")+'</p><p><b>GSTIN:</b> '+esc(inv.seller.gstin||"Unregistered")+'</p><p><b>State:</b> '+esc(st?st[1]:"")+'</p></div><div class="gi-tax-title"><b>TAX INVOICE</b><small>Original for recipient</small><p><b>Invoice No.</b> '+esc(inv.number)+'</p><p><b>Date</b> '+esc(inv.date)+'</p></div></div><hr><div class="gi-billto"><b>Bill To</b><h3>'+esc(inv.buyer.name||"Customer")+'</h3><p>'+esc(inv.buyer.address).replace(/\n/g,"<br>")+'</p><p>GSTIN: '+esc(inv.buyer.gstin||"—")+'</p><p>Place of supply: '+esc(bt?bt[1]:"")+'</p></div><table class="gi-paper-table"><thead><tr><th>#</th><th>Description</th><th>HSN/SAC</th><th>Qty</th><th>Rate</th><th>GST</th><th>Taxable</th><th>Amount</th></tr></thead><tbody>'+lines+'</tbody></table><div class="gi-paper-totals"><div><span>Taxable value</span><b>'+money(inv.subtotal)+'</b></div><div><span>'+(inv.interstate?"IGST":"CGST + SGST")+'</span><b>'+money(inv.tax)+'</b></div><div class="gi-paper-grand"><span>Total</span><b>'+money(inv.total)+'</b></div></div><p class="gi-notes">'+esc(inv.notes||"")+'</p><div class="gi-sign">Authorised Signatory</div><footer>Thank you for your business · Generated with HisaabNow</footer></article>';
  }
  function preview() { var inv=readForm();$("gst-preview").innerHTML=invoiceHTML(inv);$("gst-preview-wrap").hidden=false;$("gst-preview-wrap").scrollIntoView({behavior:"smooth",block:"start"}); }
  function save() {
    var inv=readForm(),err=[];
    if(!inv.seller.name)err.push("Enter your business name.");
    if(!inv.buyer.name)err.push("Enter the customer name.");
    if(!inv.number)err.push("Enter an invoice number.");
    if(!inv.date)err.push("Select the invoice date.");
    if(!validGSTIN(inv.seller.gstin))err.push("Seller GSTIN format looks incorrect.");
    if(!validGSTIN(inv.buyer.gstin))err.push("Customer GSTIN format looks incorrect.");
    if(!items.some(function(x){return x.name&&Number(x.qty)>0&&Number(x.rate)>=0;}))err.push("Add at least one item with a description and quantity.");
    if(err.length){$("gst-errors").innerHTML=err.map(function(x){return "<li>"+esc(x)+"</li>";}).join("");$("gst-errors").hidden=false;return;}
    $("gst-errors").hidden=true;inv.status="saved";var at=records.findIndex(function(x){return x.id===inv.id;});if(at>=0)records[at]=inv;else records.unshift(inv);
    if(!persist()){alert("Could not save on this device. Check available storage.");return;}
    current=inv;renderHistory();$("gst-preview").innerHTML=invoiceHTML(inv);$("gst-preview-wrap").hidden=false;toast("Invoice saved on this device.");
  }
  function toast(t){var el=$("gst-toast");el.textContent=t;el.classList.add("show");setTimeout(function(){el.classList.remove("show");},2400);}
  function renderHistory() {
    $("gst-history").innerHTML=records.length?records.slice(0,30).map(function(x){return '<button type="button" class="gi-history-row" data-open="'+esc(x.id)+'"><span><b>'+esc(x.number)+'</b><small>'+esc(x.buyer.name)+' · '+esc(x.date)+'</small></span><strong>'+money(x.total)+'</strong></button>';}).join(""):'<div class="gi-empty">Your saved invoices will appear here.</div>';
    root.querySelectorAll("[data-open]").forEach(function(b){b.addEventListener("click",function(){var x=records.find(function(v){return v.id===b.dataset.open;});if(!x)return;current=x;fill(x);$("gst-preview").innerHTML=invoiceHTML(x);$("gst-preview-wrap").hidden=false;});});
  }
  function fill(inv) {
    $("seller-name").value=inv.seller.name;$("seller-phone").value=inv.seller.phone;$("seller-address").value=inv.seller.address;$("seller-gstin").value=inv.seller.gstin;$("seller-state").value=inv.seller.state;
    $("buyer-name").value=inv.buyer.name;$("buyer-phone").value=inv.buyer.phone;$("buyer-address").value=inv.buyer.address;$("buyer-gstin").value=inv.buyer.gstin;$("buyer-state").value=inv.buyer.state;
    $("invoice-no").value=inv.number;$("invoice-date").value=inv.date;$("invoice-notes").value=inv.notes||"";items=inv.items.map(function(x){return{name:x.name,hsn:x.hsn,qty:x.qty,unit:x.unit,rate:x.rate,gst:x.gst};});renderItems();
  }
  function newInvoice() {
    current=null;items=[seedItem()];var s=shop(),sg=String(s.gstin||s.GSTIN||s.gstNo||"").toUpperCase(),st=gstState(sg)||"09";
    $("seller-name").value=s.name||s.store||s.shopName||"";$("seller-phone").value=s.phone||s.mobile||"";$("seller-address").value=s.address||"";
    $("seller-gstin").value=sg;$("seller-state").value=st;
    $("buyer-name").value="";$("buyer-phone").value="";$("buyer-address").value="";$("buyer-gstin").value="";$("buyer-state").value=st;
    $("invoice-no").value="INV-"+String(records.length+1).padStart(3,"0");$("invoice-date").value=today();$("invoice-notes").value="";
    $("gst-preview-wrap").hidden=true;$("gst-errors").hidden=true;renderItems();
    try{var ps=window.Store&&Store.list?Store.list("prods"):[];var cs=window.Store&&Store.list?Store.list("custs"):[];$("gst-catalog-hint").textContent=(ps.length||cs.length)?(ps.length+" saved products and "+cs.length+" customers available in your HisaabNow account. Product/customer autofill is next."):"You can start with manual item entry; saved product/customer selection is coming next.";}catch(e){}
  }
  function printInvoice() {
    var content=$("gst-preview").innerHTML;if(!content)return;
    var w=window.open("","_blank","width=980,height=760");if(!w){alert("Please allow pop-ups to print or save your invoice.");return;}
    w.document.write('<!doctype html><html><head><title>GST Invoice</title><style>body{font:13px Arial;color:#222;padding:20px}.gi-paper{max-width:900px;margin:auto}.gi-paper-head{display:flex;justify-content:space-between;gap:30px}.gi-paper-table{width:100%;border-collapse:collapse;margin-top:24px}.gi-paper-table th,.gi-paper-table td{border:1px solid #ddd;padding:8px;text-align:left}.gi-paper-table .num{text-align:right}.gi-paper-totals{width:300px;margin:18px 0 0 auto}.gi-paper-totals div{display:flex;justify-content:space-between;padding:6px}.gi-paper-grand{font-size:18px;font-weight:bold;border-top:2px solid #222}.gi-sign{text-align:right;margin-top:50px}.gi-paper footer{text-align:center;margin-top:32px;color:#777}.gi-tax-title{text-align:right}.gi-tax-title p{margin:7px 0}.gi-paper h2{margin:0 0 8px}.gi-paper p{margin:4px 0}.gi-paper hr{border:0;border-top:1px solid #ddd;margin:18px 0}@media print{body{padding:0}}</style></head><body>'+content+'<script>window.onload=function(){window.print()}<\/script></body></html>');
    w.document.close();
  }
  function close() { if(root)root.classList.remove("open");document.body.classList.remove("hn-gst-open"); }
  function open() { if(!root)return;load();newInvoice();renderHistory();root.classList.add("open");document.body.classList.add("hn-gst-open"); }
  function mount() {
    if(document.getElementById("hn-gst-entry"))return;
    var cards=document.querySelectorAll(".menu-card"),target=null;
    cards.forEach(function(c){if(!target&&c.querySelector("#more-reports-entry"))target=c;});
    if(!target){var title=Array.prototype.find.call(document.querySelectorAll(".menu-group-title"),function(x){return /REPORTS/i.test(x.textContent||"");});target=title&&title.nextElementSibling;}
    if(target){var b=document.createElement("button");b.type="button";b.id="hn-gst-entry";b.className="menu-item";b.innerHTML='<div class="menu-icon" style="background:#F3E8FF;color:#6D28D9"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3h10l4 4v14H3V3z"/><path d="M7 3v5h10V3M7 13h10M7 17h7"/></svg></div><div class="menu-text"><div class="menu-label">GST Invoice</div><div class="menu-sub">Create and manage tax invoices</div></div><span class="menu-chev">›</span>';b.addEventListener("click",open);target.insertBefore(b,target.firstChild);}
    root=document.createElement("div");root.id="hn-gst-overlay";root.innerHTML='<div class="gi-shell"><header class="gi-header"><div><div class="gi-brand">HisaabNow <span>GST Invoice</span></div><small>Create professional GST invoices</small></div><button type="button" class="gi-close" aria-label="Close">×</button></header><div class="gi-layout"><main class="gi-main"><div class="gi-title-row"><div><h1>Create GST Invoice</h1><p>Fill invoice details and preview in real time.</p></div><button type="button" class="gi-secondary" id="gst-new">＋ New invoice</button></div><section class="gi-card"><h2>Business details</h2><div class="gi-grid"><label>Business name<input id="seller-name" autocomplete="organization"></label><label>Phone<input id="seller-phone" inputmode="tel"></label><label class="gi-span">Business address<textarea id="seller-address" rows="2"></textarea></label><label>GSTIN<input id="seller-gstin" maxlength="15" placeholder="15-character GSTIN"></label><label>State<select id="seller-state">'+stateOptions("09")+'</select></label></div></section><section class="gi-card"><h2>Customer details</h2><div class="gi-grid"><label>Customer name<input id="buyer-name"></label><label>Phone<input id="buyer-phone" inputmode="tel"></label><label class="gi-span">Address<textarea id="buyer-address" rows="2"></textarea></label><label>Customer GSTIN<input id="buyer-gstin" maxlength="15"></label><label>Place of supply<select id="buyer-state">'+stateOptions("09")+'</select></label></div></section><section class="gi-card"><h2>Invoice details</h2><div class="gi-grid"><label>Invoice number<input id="invoice-no" maxlength="16"></label><label>Invoice date<input id="invoice-date" type="date"></label><label class="gi-span">Notes / payment terms<textarea id="invoice-notes" rows="2" placeholder="Bank details, terms and conditions (optional)"></textarea></label></div></section><section class="gi-card"><div class="gi-card-head"><h2>Products / Items</h2><button type="button" class="gi-secondary" id="gst-add">＋ Add item</button></div><div id="gst-lines"></div><div id="gst-totals" class="gi-totals"></div><div id="gst-errors" class="gi-errors" hidden></div><p class="gi-hint" id="gst-catalog-hint"></p></section><div class="gi-actions"><button type="button" class="gi-primary" id="gst-preview-btn">Preview invoice</button><button type="button" class="gi-secondary" id="gst-save">Save invoice</button></div><section class="gi-card" id="gst-preview-wrap" hidden><div class="gi-card-head"><h2>Invoice preview</h2><button type="button" class="gi-primary" id="gst-print">Download / Print PDF</button></div><div id="gst-preview"></div></section></main><aside class="gi-side"><section class="gi-card"><h2>My invoices</h2><div id="gst-history"></div><p class="gi-hint">Saved on this device in this first build. Cloud sync and subscription controls will be connected in the next milestone.</p></section><section class="gi-card gi-upgrade"><b>Upgrade to HisaabNow Pro</b><p>Unlimited invoices, saved customers and products, and custom invoice branding.</p><button type="button" class="gi-secondary" id="gst-plan">View subscription</button></section></aside></div><div class="gi-toast" id="gst-toast" role="status"></div></div>';
    document.body.appendChild(root);
    root.querySelector(".gi-close").addEventListener("click",close);
    $("gst-new").addEventListener("click",newInvoice);
    $("gst-add").addEventListener("click",function(){items.push(seedItem());renderItems();});
    $("gst-preview-btn").addEventListener("click",preview);
    $("gst-save").addEventListener("click",save);
    $("gst-print").addEventListener("click",printInvoice);
    $("gst-plan").addEventListener("click",function(){close();if(window.App&&App.openSubscription)App.openSubscription();});
    ["seller-gstin","seller-state","buyer-state"].forEach(function(id){$(id).addEventListener("change",updateTotals);});
    $("seller-gstin").addEventListener("blur",function(){var s=gstState(this.value);if(s&&STATES.some(function(x){return x[0]===s;}))$("seller-state").value=s;updateTotals();});
    $("buyer-gstin").addEventListener("blur",function(){var s=gstState(this.value);if(s&&STATES.some(function(x){return x[0]===s;}))$("buyer-state").value=s;updateTotals();});
    renderItems();
  }
  function boot() {
    mount();
    var tries=0,iv=setInterval(function(){tries++;if(document.getElementById("hn-gst-entry")){clearInterval(iv);return;}mount();if(tries>30)clearInterval(iv);},500);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
  window.HNGSTInvoice={open:open,close:close,version:"0.1.0"};
})();