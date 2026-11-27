// fix.js V2 - سرعة المالك + سرعة طلبات المطعم
function showToast(msg){
  let old=document.getElementById("toastFix");
  if(old) old.remove();
  let t=document.createElement("div");
  t.id="toastFix";
  t.textContent=msg;
  t.style.cssText="position:fixed;top:70px;left:50%;transform:translateX(-50%);background:#0F2A1D;color:#fff;padding:14px 22px;border-radius:14px;font-weight:800;z-index:9999;text-align:center;max-width:90%";
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),3500);
}
function saveFastFix(){
  try{ localStorage.setItem("smart_menu_v1", JSON.stringify(DB)); }catch(e){}
  try{ saveDB(); }catch(e){}
}

window.addEventListener("load", function(){
  setTimeout(function(){

    // ===== 1. المالك - قبول =====
    window.ownerApprove = function(id){
      let r = DB.restaurants.find(x=>x.id==id);
      if(!r) return;
      r.status="نشط";
      let end=new Date(); end.setDate(end.getDate()+PLANS[r.plan].days);
      r.end=end.toISOString(); r.start=new Date().toISOString();
      saveFastFix(); showOwner();
      showToast("✅ تم القبول - مطعم "+r.name+" أصبح نشط");
    };

    // ===== 2. المالك - تجديد =====
    window.ownerRenew = function(id){
      let r = DB.restaurants.find(x=>x.id==id);
      if(!r) return;
      let end=new Date(r.end);
      if(end < new Date()) end=new Date();
      end.setDate(end.getDate()+PLANS[r.plan].days);
      r.end=end.toISOString(); r.status="نشط";
      saveFastFix(); showOwner();
      showToast("✅ تم التجديد - "+r.name+" ينتهي الآن: "+fmt(r.end));
    };

    // ===== 3. المالك - إلغاء =====
    window.ownerCancel = function(id){
      if(!confirm("إلغاء وحذف هذا المطعم؟")) return;
      DB.restaurants=DB.restaurants.filter(x=>x.id!=id);
      saveFastFix(); showOwner();
      showToast("تم إلغاء المطعم");
    };

    // ===== 4. المالك - فتح مطعم جديد =====
    window.ownerCreate = function(){
      let name=document.getElementById("om_name").value.trim();
      let phone=document.getElementById("om_phone").value.trim();
      let pass=document.getElementById("om_pass").value||"1234";
      let plan=document.getElementById("om_plan").value;
      if(!name||!phone) return alert("اكتب الاسم والرقم");
      let now=new Date(),end=new Date(); end.setDate(now.getDate()+PLANS[plan].days);
      DB.restaurants.push({id:"r"+Date.now(),name,owner:name,phone,pass,plan,status:"نشط",start:now.toISOString(),end:end.toISOString(),wallets:{},menu:[],orders:[]});
      saveFastFix(); showOwner();
      showToast("✅ تم فتح المطعم - "+name);
    };

    // ===== 5. المطعم - حفظ ونشر المنيو سريع =====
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
      renderOrders();
      showToast("✅ تم الحفظ والنشر للزبائن");
    };

    // ===== 6. المطعم - الموافقة على الطلب سريع =====
    window.doneOrder = function(i){
      curRest.orders[i].status="تم";
      saveFastFix(); renderOrders();
      showToast("✅ تم تأكيد الطلب - طاولة "+curRest.orders[i].table);
    };

    // ===== 7. المطعم - حذف الطلب سريع =====
    window.delOrder = function(i){
      if(confirm("حذف الطلب؟")){
        curRest.orders.splice(i,1);
        saveFastFix(); renderOrders();
        showToast("تم حذف الطلب");
      }
    };

    // ===== 8. المطعم - إضافة صنف سريع =====
    window.addDish = function(){
      let n=document.getElementById("p_name").value.trim();
      let pr=+document.getElementById("p_price").value;
      if(!n||!pr) return alert("اكتب الاسم والسعر");
      curRest.menu.push({name:n,price:pr,cat:document.getElementById("p_cat").value||"عام",img:imgData||"https://via.placeholder.com/400x300?text="+encodeURIComponent(n)});
      imgData="";
      document.getElementById("p_name").value="";
      document.getElementById("p_price").value="";
      renderRestMenu();
      showToast("تمت الإضافة - اضغط الآن حفظ ونشر ✅");
    };

  }, 600);
});
