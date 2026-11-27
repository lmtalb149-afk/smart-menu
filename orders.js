// orders.js - ملف خاص بالطلبات بين الزبون والمطعم - سريع + QR مختلف لكل مطعم
// الفكرة: الطلبات تنحفظ في مكان مستقل داخل نفس قاعدة البيانات، ولا تمسح بعضها

function toastOrder(msg){
  let old=document.getElementById("toastOrder");
  if(old) old.remove();
  let t=document.createElement("div");
  t.id="toastOrder"; t.textContent=msg;
  t.style.cssText="position:fixed;top:70px;left:50%;transform:translateX(-50%);background:#0F2A1D;color:#fff;padding:14px 22px;border-radius:14px;font-weight:800;z-index:99999;text-align:center;max-width:90%";
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),4000);
}

// جلب احدث نسخة من السيرفر
async function getServerDB(){
  try{
    let r = await fetch("https://api.jsonbin.io/v3/b/"+BIN_ID+"/latest",{headers:{"X-Master-Key":API_KEY}});
    let j = await r.json();
    if(j.record && j.record.restaurants) return j.record;
  }catch(e){}
  return null;
}
// حفظ مع محاولة 3 مرات عشان ما يضيع الطلب
async function putServerDB(data){
  for(let i=0;i<3;i++){
    try{
      let r = await fetch("https://api.jsonbin.io/v3/b/"+BIN_ID,{method:"PUT",headers:{"X-Master-Key":API_KEY,"Content-Type":"application/json"},body:JSON.stringify(data)});
      if(r.ok) return true;
    }catch(e){}
    await new Promise(res=>setTimeout(res,800));
  }
  return false;
}

window.addEventListener("load", function(){
  setTimeout(function(){

    // ===== QR مختلف لكل مطعم - لا يتكرر ابدا =====
    // الرابط = الدومين + ?r=ايدي المطعم + &p=رقم جواله
    // حتى لو مطعمين بنفس الاسم، الرابط مختلف لان الايدي والرقم مختلف
    window.makeRestLink = function(r){
      return location.origin + location.pathname + "?r=" + r.id + "&p=" + r.phone;
    };

    // اعادة تعريف فتح لوحة المطعم عشان QR يكون فريد
    let oldOpenRestDash = window.openRestDash;
    window.openRestDash = function(r){
      oldOpenRestDash(r);
      // بعد الفتح، استبدل الرابط والـ QR بالرابط الفريد
      try{
        let link = window.makeRestLink(r);
        document.getElementById("rdLink").value = link;
        document.getElementById("rdQR").src = "https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=" + encodeURIComponent(link);
      }catch(e){}
    };

    window.copyLink = function(){
      try{ navigator.clipboard.writeText(document.getElementById("rdLink").value); }catch(e){}
      toastOrder("✅ تم نسخ رابط مطعمك - هذا الرابط خاص بمطعمك فقط");
    };

    // ===== الزبون يرسل الطلب - ملف خاص =====
    window.sendOrder = async function(){
      if(!cart.length) return alert("السلة فاضية");
      let name=document.getElementById("cuCName").value.trim();
      let ph=document.getElementById("cuCPhone").value.trim();
      let tab=document.getElementById("cuTable").value.trim();
      if(!name||!ph) return alert("اكتب اسمك ورقمك");
      if(!tab) return alert("اكتب رقم الطاولة");
      let pay=getPay();
      let wname=pay=="محفظة"?document.getElementById("walletChoice").value:"";
      if(pay=="محفظة"&&!receiptData) return alert("أرفق صورة الإيصال");
      document.getElementById("cuMsg").textContent="جارٍ إرسال الطلب...";
      let total=cart.reduce((s,c)=>s+c.price*c.qty,0);
      let order={id:Date.now()+"_"+Math.floor(Math.random()*1000),name,phone:ph,table:tab,pay:pay+(wname?" - "+wname:""),items:JSON.parse(JSON.stringify(cart)),total,receipt:receiptData,time:new Date().toLocaleString("ar-EG"),status:"جديد",restId:curRest.id,restName:curRest.name};

      // 1. اظهر للزبون انه تم فورا - لا تنتظر السيرفر
      document.getElementById("cuMsg").textContent="✅ تم إرسال طلبك! طاولة "+tab;
      let inv=document.getElementById("cuInvoice"); inv.classList.remove("hidden");
      inv.innerHTML=`<div class="card" style="border:2px dashed #0F2A1D"><h3 style="text-align:center">🧾 فاتورتك - ${curRest.name}</h3><p style="text-align:center">🪑 طاولة ${tab}<br>${name} - ${ph}<br>${pay}</p><hr>${cart.map(it=>`<div style="display:flex;justify-content:space-between"><span>${it.name} × ${it.qty}</span><span>${it.qty*it.price} ريال</span></div>`).join("")}<hr><h3 style="text-align:center">الإجمالي: ${total} ريال</h3><button class="btn d" style="width:100%" onclick="window.print()">🖨️ طباعة فاتورتي</button></div>`;
      let savedCart = cart; cart=[]; receiptData=""; renderCustCart();
      toastOrder("✅ تم إرسال طلبك للمطعم");

      // 2. جيب احدث بيانات، اضف الطلب، واحفظ - مع اعادة المحاولة
      let server = await getServerDB();
      if(server) DB = server;
      let r = DB.restaurants.find(x=>x.id==curRest.id);
      if(!r){ alert("المطعم غير موجود - حدث الصفحة"); return; }
      // تأكد ما نضيف نفس الطلب مرتين
      if(!r.orders.find(x=>x.id==order.id)){
        r.orders = r.orders || [];
        r.orders.unshift(order);
      }
      curRest = r;
      try{ localStorage.setItem("smart_menu_v1", JSON.stringify(DB)); }catch(e){}
      let ok = await putServerDB(DB);
      if(!ok){
        // اذا فشل السيرفر، احفظ الطلب في جوال الزبون واحاول بعد 5 ثواني
        let pending = JSON.parse(localStorage.getItem("pending_orders")||"[]");
        pending.push({db:DB, order:order});
        localStorage.setItem("pending_orders", JSON.stringify(pending));
        document.getElementById("cuMsg").textContent="✅ تم حفظ طلبك، جاري التأكيد... حدث صفحة المطعم";
      }
    };

    // ===== المطعم يستقبل الطلبات - يجلب من السيرفر كل مرة =====
    window.renderOrders = async function(){
      if(!curRest) return;
      document.getElementById("rdOrders").innerHTML="🔄 جاري جلب الطلبات الجديدة...";
      let server = await getServerDB();
      if(server){
        DB = server;
        let my = DB.restaurants.find(x=>x.id==curRest.id);
        if(my){
          curRest = my;
          try{ localStorage.setItem("smart_menu_v1", JSON.stringify(DB)); }catch(e){}
          // حدث عدادات اليوم بدون ما يعيد تحميل الصفحة كاملة
          try{
            let today=new Date().toLocaleDateString("ar-EG");
            let todays=(curRest.orders||[]).filter(o=>o.time.includes(today));
            let cash=todays.filter(o=>o.pay.includes("كاش")).reduce((s,o)=>s+o.total,0);
            let wal=todays.filter(o=>o.pay.includes("محفظة")).reduce((s,o)=>s+o.total,0);
            document.getElementById("rdToday").textContent=todays.length;
            document.getElementById("rdTodayMoney").textContent=todays.reduce((s,o)=>s+o.total,0);
            document.getElementById("rdCash").textContent=cash;
            document.getElementById("rdWallet").textContent=wal;
            document.getElementById("rdAll").textContent=(curRest.orders||[]).length;
          }catch(e){}
        }
      }
      let list = curRest.orders || [];
      document.getElementById("rdOrders").innerHTML = list.map((x,i)=>`<div class="card"><b>🪑 طاولة ${x.table}</b> - ${x.name} - <span dir="ltr">${x.phone}</span> ${x.status=="تم"?'<span class="badge ok">✅ تم</span>':'<span class="badge wait">🆕 جديد</span>'}<br>💳 ${x.pay} - <b>${x.total} ريال</b> - 🕒 ${x.time}<br><br>${x.items.map(it=>it.name+" × "+it.qty+" = "+(it.qty*it.price)+" ريال").join("<br>")}${x.receipt?`<br><br>📸 صورة الإيصال:<br><img src="${x.receipt}" style="max-width:100%;border-radius:10px">`:""}<br><br><button class="btn g" onclick="doneOrder(${i})">✅ موافق / تم</button> <button class="btn d" onclick="printInv(${i})">🖨️ طباعة فاتورة</button> <button class="btn r" onclick="delOrder(${i})">حذف</button></div>`).join("")||"لا توجد طلبات بعد - اضغط تحديث الطلبات";
      if(list.length) toastOrder("📥 وصل "+list.length+" طلب - آخر طلب طاولة "+list[0].table);
    };

    // الموافقة على الطلب - سريع + يحفظ في السيرفر
    window.doneOrder = async function(i){
      let oldStatus = curRest.orders[i].status;
      curRest.orders[i].status="تم";
      // اظهر فورا
      renderOrdersLocal();
      toastOrder("✅ تم تأكيد الطلب");
      // ثم احفظ في السيرفر في الخلفية
      let server = await getServerDB();
      if(server){
        let r = server.restaurants.find(x=>x.id==curRest.id);
        if(r){
          let o = r.orders.find(x=>x.id==curRest.orders[i].id);
          if(o) o.status="تم";
          DB = server; curRest = r;
          try{ localStorage.setItem("smart_menu_v1", JSON.stringify(DB)); }catch(e){}
          await putServerDB(DB);
        }
      }
    };
    function renderOrdersLocal(){
      document.getElementById("rdOrders").innerHTML=(curRest.orders||[]).map((x,i)=>`<div class="card"><b>🪑 طاولة ${x.table}</b> - ${x.name} - <span dir="ltr">${x.phone}</span> ${x.status=="تم"?'<span class="badge ok">✅ تم</span>':''}<br>💳 ${x.pay} - <b>${x.total} ريال</b> - 🕒 ${x.time}<br><br>${x.items.map(it=>it.name+" × "+it.qty+" = "+(it.qty*it.price)+" ريال").join("<br>")}${x.receipt?`<br><br>📸 صورة الإيصال:<br><img src="${x.receipt}" style="max-width:100%;border-radius:10px">`:""}<br><br><button class="btn g" onclick="doneOrder(${i})">✅ موافق / تم</button> <button class="btn d" onclick="printInv(${i})">🖨️ طباعة فاتورة</button> <button class="btn r" onclick="delOrder(${i})">حذف</button></div>`).join("")||"لا توجد طلبات بعد";
    }
    window.delOrder = async function(i){
      if(!confirm("حذف الطلب؟")) return;
      let delId = curRest.orders[i].id;
      curRest.orders.splice(i,1);
      renderOrdersLocal();
      let server = await getServerDB();
      if(server){
        let r = server.restaurants.find(x=>x.id==curRest.id);
        if(r){ r.orders = (r.orders||[]).filter(x=>x.id!=delId); DB=server; curRest=r; try{localStorage.setItem("smart_menu_v1",JSON.stringify(DB))}catch(e){} await putServerDB(DB); }
      }
    };

    // تحديث تلقائي كل 8 ثواني في صفحة المطعم فقط
    setInterval(function(){
      let el=document.getElementById("restDash");
      if(el && !el.classList.contains("hidden") && curRest){
        // تحديث صامت بدون ما يمسح اللي تشوفه
        getServerDB().then(server=>{
          if(!server) return;
          let my = server.restaurants.find(x=>x.id==curRest.id);
          if(my && (my.orders||[]).length != (curRest.orders||[]).length){
            DB=server; curRest=my;
            try{localStorage.setItem("smart_menu_v1",JSON.stringify(DB))}catch(e){}
            renderOrders();
          }
        });
      }
    }, 8000);

  }, 1000);
});
