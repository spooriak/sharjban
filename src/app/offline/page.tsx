export const metadata = { title: "عدم اتصال" };
export default function Offline() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-bold">اتصال اینترنت برقرار نیست</h1>
      <p className="max-w-sm text-sm text-muted-foreground">برای حفظ صحت اطلاعات مالی، مشاهده و ثبت اطلاعات فقط در حالت آنلاین امکان‌پذیر است. پس از برقراری اتصال، صفحه را دوباره بارگذاری کنید.</p>
    </main>
  );
}
