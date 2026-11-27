// fix.js V3 - سرعة المالك + وصول الطلبات فعلا
function showToast(msg){
  let old=document.getElementById("toastFix");
  if(old) old.remove();
  let t=document.createElement("div");
  t.id="toastFix"; t.textContent=msg;
  t.style.cssText="position:fixed;top:70px;left:50%;transform:translateX(-50%);background:#0F2A1D;color:#fff;padding:14px 22px;border-radius:14px;font-weight:800;z-index:9999;text-align:center;max-width:90%";
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),3500);
}
function saveFastFix(){
  try{ localStorage.setItem("smart_menu_v1", JSON.stringify(DB)); }catch(e){}
  try{ saveDB(); }catch(e){}
}
// جيب احدث بيانات من السيرفر بدون ما تمسح اللي في الجوال
async function fetchFresh(){
  try{
    let r = await fetch("https://api.jsonbin.io/v3/b/"+BIN_ID+"/latest",{headers:{"X-Master-Key":API_KEY}});
    let j = await r.json();
    if(j.record && j.record.restaurants){
      // ادمج الطلبات: خذ طلبات السيرفر + طلبات الجوال بدون تكرار
      let serverRests = j.record.restaurants;
      // اذا كنا في صفحة مطعم، حدث مطعمنا من السيرفر
      if(curRest){
        let s = serverRests.find(x=>x.id==curRest.id);
        if(s){
          // احتفظ بمنيو الجوال اذا كان احدث، لكن خذ طلبات السيرفر
          let mergedOrders = s.orders || [];
          // اضف اي طلب في الجوال مو موجود في السيرفر
          (curRest.orders||[]).forEach(o=>{
            if(!mergedOrders.find(x=>x.id==o.id)) mergedOrders.unshift(o);
          });
          curRest.orders = mergedOrders;
          // حدث DB كامل من السيرفر ثم رجع طلباتنا المدموجة
          DB = j.record;
          let my = DB.restaurants.find(x=>x.id==curRest.id);
          if(my) my.orders = mergedOrders;
          localStorage.setItem("smart_menu_v1", JSON.stringify(DB));
          return true;
        }
      } else {
        DB = j.record;
        localStorage.setItem("smart_menu_v1", JSON.stringify(DB));
        return true;
      }
    }
  }catch(e){}
  return false;
}

window.addEventListener("load", function(){
  setTimeout(function(){

    // ===== المالك =====
    window.ownerApprove = function(id){
      let r = DB.restaurants.find(x=>x.id==id); if(!r) return;
      r.status="نشط"; let end=new Date(); end.setDate(end.getDate()+PLANS[r.plan].days);
      r.end=end.toISOString(); r.start=new Date().toISOString();
      saveFastFix(); showOwner(); showToast("✅ تم القبول - مطعم "+r.name+" أصبح نشط");
    };
    window.ownerRenew = function(id){
      let r = DB.restaurants.find(x=>x.id==id); if(!r) return;
      let end=new Date(r.end); if(end < new Date()) end=new Date();
      end.setDate(end.getDate()+PLANS[r.plan].days);
      r.end=end.toISOString(); r.status="نشط";
      saveFastFix(); showOwner(); showToast("✅ تم التجديد - "+r.name+" ينتهي الآن: "+fmt(r.end));
    };
    window.ownerCancel = function(id){
      if(!confirm("إلغاء وحذف هذا المطعم؟")) return;
      DB.restaurants=DB.restaurants.filter(x=>x.id!=id);
      saveFastFix(); showOwner(); showToast("تم إلغاء المطعم");
    };
    window.ownerCreate = function(){
      let name=document.getElementById("om_name").value.trim();
      let phone=document.getElementById("om_phone").value.trim();
      let pass=document.getElementById("om_pass").value||"1234";
      let plan=document.getElementById("om_plan").value;
      if(!name||!phone) return alert("اكتب الاسم والرقم");
      let now=new Date(),end=new Date(); end.setDate(now.getDate()+PLANS[plan].days);
      DB.restaurants.push({id:"r"+Date.now(),name,owner:name,phone,pass,plan,status:"نشط",start:now.toISOString(),end:end.toISOString(),wallets:{},menu:[],orders:[]});
      saveFastFix(); showOwner(); showToast("✅ تم فتح المطعم - "+name);
    };

    // ===== المطعم - حفظ سريع =====
    window.saveRest = function(){
      curRest.wallets={};
      let a=document.getElementById("w_jib").value.trim();
      let b=document.getElementById("w_flus").value.trim();
      let c=document.getElementById("w_kar").value.trim();
      let d=document.getElementById("w_jaw").value.trim();
      let e=document.getElementById("w_one").value.trim();
      if(a)curRest.wallets["محفظة جيب"]=a;
      if(b)curRest.wallets["محفظة فلوسك"]=b;
      if(c)curRest.wallets["الكريمي جوالي"]=c;
      if(d)curRest.wallets["محفظة جوالي"]=d;
      if(e)curRest.wallets["ون كاش"]=e;
      saveFastFix();
      document.getElementById("rdMsg").textContent="✅ تم الحفظ والنشر للزبائن!";
      renderOrders(); showToast("✅ تم الحفظ والنشر للزبائن");
    };

    // ===== المطعم - تحديث الطلبات يجيب من السيرفر فعلا =====
    window.renderOrders = async function(){
      if(curRest){
        document.getElementById("rdOrders").innerHTML="جارٍ جلب الطلبات...";
        await fetchFresh();
        // بعد الجلب، حدث عدادات لوحة المطعم
        try{ openRestDash(curRest); }catch(e){}
      }
      // عرض الطلبات الاصلي
      document.getElementById("rdOrders").innerHTML=(curRest.orders||[]).map((x,i)=>`<div class="card"><b>🪑 طاولة ${x.table}</b> - ${x.name} - <span dir="ltr">${x.phone}</span> ${x.status=="تم"?'<span class="badge ok">✅ تم</span>':''}<br>💳 ${x.pay} - <b>${x.total} ريال</b> - 🕒 ${x.time}<br><br>${x.items.map(it=>it.name+" × "+it.qty+" = "+(it.qty*it.price)+" ريال").join("<br>")}${x.receipt?`<br><br>📸 صورة الإيصال:<br><img src="${x.receipt}" style="max-width:100%;border-radius:10px">`:""}<br><br><button class="btn g" onclick="doneOrder(${i})">✅ موافق / تم</button> <button class="btn d" onclick="printInv(${i})">🖨️ طباعة فاتورة</button> <button class="btn r" onclick="delOrder(${i})">حذف</button></div>`).join("")||"لا توجد طلبات بعد";
      if(curRest && curRest.orders && curRest.orders.length) showToast("📥 وصل "+curRest.orders.length+" طلب");
    };

    window.doneOrder = function(i){
      curRest.orders[i].status="تم"; saveFastFix(); renderOrders(); showToast("✅ تم تأكيد الطلب");
    };
    window.delOrder = function(i){
      if(confirm("حذف الطلب؟")){ curRest.orders.splice(i,1); saveFastFix(); renderOrders(); showToast("تم حذف الطلب"); }
    };
    window.addDish = function(){
      let n=document.getElementById("p_name").value.trim();
      let pr=+document.getElementById("p_price").value;
      if(!n||!pr) return alert("اكتب الاسم والسعر");
      curRest.menu.push({name:n,price:pr,cat:document.getElementById("p_cat").value||"عام",img:imgData||"https://via.placeholder.com/400x300?text="+encodeURIComponent(n)});
      imgData=""; document.getElementById("p_name").value=""; document.getElementById("p_price").value="";
      renderRestMenu(); showToast("تمت الإضافة - اضغط الآن حفظ ونشر ✅");
    };

    // ===== الزبون - ارسال الطلب يجيب احدث بيانات ثم يرسل =====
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
      let order={id:Date.now(),name,phone:ph,table:tab,pay:pay+(wname?" - "+wname:""),items:cart,total,receipt:receiptData,time:new Date().toLocaleString("ar-EG"),status:"جديد"};
      // جيب احدث بيانات قبل الارسال عشان ما نمسح طلبات غيرنا
      await fetchFresh();
      let r=DB.restaurants.find(x=>x.id==curRest.id);
      if(!r) r=curRest;
      r.orders=r.orders||[]; r.orders.unshift(order); curRest=r;
      saveFastFix();
      document.getElementById("cuMsg").textContent="✅ تم إرسال طلبك! طاولة "+tab;
      let inv=document.getElementById("cuInvoice"); inv.classList.remove("hidden");
      inv.innerHTML=`<div class="card" style="border:2px dashed #0F2A1D"><h3 style="text-align:center">🧾 فاتورتك - ${curRest.name}</h3><p style="text-align:center">🪑 طاولة ${tab}<br>${name} - ${ph}<br>${pay}</p><hr>${cart.map(it=>`<div style="display:flex;justify-content:space-between"><span>${it.name} × ${it.qty}</span><span>${it.qty*it.price} ريال</span></div>`).join("")}<hr><h3 style="text-align:center">الإجمالي: ${total} ريال</h3><button class="btn d" style="width:100%" onclick="window.print()">🖨️ طباعة فاتورتي</button></div>`;
      cart=[]; receiptData=""; renderCustCart();
      showToast("✅ تم إرسال طلبك للمطعم");
    };

    // تحديث تلقائي كل 15 ثانية في صفحة المطعم
    setInterval(function(){
      let el=document.getElementById("restDash");
      if(el && !el.classList.contains("hidden") && curRest){
        renderOrders();
      }
    }, 15000);

  }, 600);
});
