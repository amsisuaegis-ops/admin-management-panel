export type WorkspaceModuleKey = "pricing" | "orders" | "projects" | "modules" | "banners";
export type WorkspaceField = { key:string; label:string; type?:"text"|"number"|"url"|"date"|"select"|"textarea"; required?:boolean; placeholder?:string; options?:{value:string;label:string}[]; min?:number; max?:number };
export type WorkspaceRecord = { id:string; module_key:WorkspaceModuleKey; title:string; description:string|null; status:string; payload:Record<string,string|number|boolean|null>; student_id?:string|null; pricing_record_id?:string|null; sort_order:number; starts_at:string|null; ends_at:string|null; created_at:string; updated_at:string };
export type WorkspaceModuleConfig = { key:WorkspaceModuleKey; title:string; description:string; singular:string; statuses:{value:string;label:string}[]; fields:WorkspaceField[]; allowDelete:boolean };
const choices=(items:[string,string][])=>items.map(([value,label])=>({value,label}));
export const workspaceModules:Record<WorkspaceModuleKey,WorkspaceModuleConfig>={
pricing:{key:"pricing",title:"تعرفه‌ها و شهریه",singular:"تعرفه",description:"تعریف بسته‌های قیمت‌گذاری بر اساس رشته، نوع کلاس، تعداد جلسات و مدت اعتبار؛ به‌علاوه تعرفه‌های کاملاً دلخواه.",allowDelete:true,statuses:choices([["draft","پیش‌نویس"],["active","فعال"],["archived","بایگانی"]]),fields:[
{key:"amount_toman",label:"مبلغ (تومان)",type:"number",required:true,min:0,max:999999999999},{key:"sport_style",label:"رشته یا سبک ورزشی",placeholder:"مثلاً بدمینتون یا کلیستنیکس"},
{key:"class_type",label:"نوع کلاس",type:"select",options:choices([["group","گروهی"],["private","خصوصی"],["online","آنلاین"],["custom","دلخواه"]])},
{key:"session_count",label:"تعداد جلسات",type:"number",min:1,max:1000},{key:"validity_days",label:"مدت اعتبار (روز)",type:"number",min:1,max:3650},{key:"custom_basis",label:"مبنای تعرفه دلخواه"}]},
orders:{key:"orders",title:"سفارش‌ها",singular:"سفارش",description:"ثبت و پیگیری سفارش، مشخصات مشتری، مبلغ و وضعیت پرداخت؛ بدون درگاه یا پرداخت خودکار.",allowDelete:false,statuses:choices([["pending","در انتظار"],["processing","در حال پردازش"],["completed","تکمیل‌شده"],["cancelled","لغوشده"]]),fields:[
{key:"order_code",label:"کد سفارش",required:true},{key:"customer_name",label:"نام مشتری",required:true},{key:"phone",label:"شماره تماس"},{key:"student_id",label:"اتصال به پرونده هنرجو",type:"select",options:choices([])},{key:"pricing_record_id",label:"تعرفه مبنا",type:"select",options:choices([])},{key:"amount_toman",label:"مبلغ سفارش (تومان؛ در صورت انتخاب تعرفه خودکار)",type:"number",min:0,max:999999999999},
{key:"payment_status",label:"وضعیت پرداخت",type:"select",options:choices([["unpaid","پرداخت‌نشده"],["pending","در انتظار تأیید"],["paid","پرداخت‌شده"],["refunded","مستردشده"]])},
{key:"payment_method",label:"روش پرداخت",type:"select",options:choices([["cash","نقدی"],["card","کارت‌خوان"],["bank_transfer","انتقال بانکی"],["other","سایر"]])},{key:"due_date",label:"تاریخ سررسید",type:"date"}]},
projects:{key:"projects",title:"پروژه‌ها",singular:"پروژه",description:"مدیریت پروژه‌ها، مسئول اجرا، اولویت، بازه زمانی و درصد پیشرفت.",allowDelete:true,statuses:choices([["planning","برنامه‌ریزی"],["active","در حال اجرا"],["on_hold","متوقف"],["completed","تکمیل‌شده"],["archived","بایگانی"]]),fields:[
{key:"owner",label:"مسئول پروژه"},{key:"priority",label:"اولویت",type:"select",options:choices([["low","کم"],["normal","عادی"],["high","زیاد"],["urgent","فوری"]])},
{key:"progress",label:"پیشرفت (درصد)",type:"number",min:0,max:100},{key:"start_date",label:"تاریخ شروع",type:"date"},{key:"due_date",label:"مهلت تکمیل",type:"date"}]},
modules:{key:"modules",title:"ماژول‌ها",singular:"ماژول",description:"فعال یا غیرفعال‌کردن ماژول‌های پنل؛ ماژول غیرفعال از منو پنهان می‌شود و دسترسی مستقیم آن نیز مسدود خواهد شد.",allowDelete:true,statuses:choices([["active","فعال"],["inactive","غیرفعال"]]),fields:[
{key:"module_key",label:"شناسه فنی",required:true,placeholder:"مثلاً student_portal"},{key:"route",label:"مسیر پنل",placeholder:"مثلاً /students"},
{key:"audience",label:"مخاطب",type:"select",options:choices([["admin","مدیریت"],["student","هنرجو"],["both","هر دو"]])},{key:"version",label:"نسخه"},{key:"owner",label:"مسئول ماژول"}]},
banners:{key:"banners",title:"تبلیغات و بنرها",singular:"بنر",description:"مدیریت محتوای بنر، تصویر، مقصد کلیک و زمان‌بندی. تا اتصال محل نمایش، بنرها در سایت عمومی رندر نمی‌شوند.",allowDelete:true,statuses:choices([["draft","پیش‌نویس"],["scheduled","زمان‌بندی‌شده"],["published","منتشرشده"],["paused","متوقف"],["archived","بایگانی"]]),fields:[
{key:"image_url",label:"نشانی تصویر",type:"url"},{key:"alt_text",label:"متن جایگزین تصویر"},{key:"target_url",label:"لینک مقصد",type:"url"},
{key:"position",label:"محل نمایش",type:"select",options:choices([["home_top","بالای صفحه اصلی"],["home_middle","میانه صفحه اصلی"],["sidebar","نوار کناری"],["student_portal","پرتال هنرجو"],["custom","دلخواه"]])},
{key:"cta_label",label:"متن دکمه"},{key:"starts_local",label:"شروع نمایش",type:"date"},{key:"ends_local",label:"پایان نمایش",type:"date"}]}
};
export const workspaceStatusLabel=(config:WorkspaceModuleConfig,status:string)=>config.statuses.find(x=>x.value===status)?.label??status;
