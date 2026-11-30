`ErrorBox`, içeriğin görünemediği yerde hatayı gösterir: isteği başarısız olan bir panel, verisi çözümlenemeyen bir
grafik, bileşeni hata fırlatan bir sayfa bölümü. Hatayı kelimelere çevirir (bir `Error`'ın `message` alanı ya da
değerin kendisi metin olarak), isteğe bağlı kalın bir başlık ekler ve bir `retry` fonksiyonu verirsen metnin altına bir
"Retry" düğmesi koyar. İkonu ve kapatma düğmesi olmayan, danger tonunda bir `Alert`'tir; böylece uygulamanın diğer
mesajlarıyla aynı görünür.

## Ne zaman kullanılır

- İçerik yüklenemedi ya da çizilemedi ve kullanıcı yeniden deneyebilir: **ErrorBox**.
- Bir form alanı geçersiz: mesajı kutuda değil, alanın kendisinde göster (**Field** / girdinin `error`'ı).
- Başarısızlık olmayan bir uyarı ya da bilgi: `tone="warn"` ya da `"info"` ile **Alert**.
- Bir işlemden sonra kısa süreli hata mesajı ("Kaydedilemedi"): danger türünde **toast**.
- Hata fırlatabilecek async bir bileşen ya da alt ağaç: onu `<Try fallback={(e, retry) => …}>` ile sar ve fallback'ten
  bir ErrorBox döndür; hata ve yeniden deneme Try'dan gelir.

## Nasıl çalışır

`ErrorBox` bir kez çalışır ve Alert'in kökünü döndürür:
`<div class="m-alert m-alert-danger m-error m-errorbox" role="alert">`.

- Metin canlı olarak önce `error`'dan, sonra `message`'tan hesaplanır: değer `message` alanı olan bir nesneyse o mesaj
  gösterilir; `message`'ı olmayan düz bir nesne JSON'u olarak gösterilir (`{"code":503}`); başka her değer
  `String(value)` ile metne çevrilir; gösterilecek bir şey yoksa (boş nesne de dahil) uygulamanın diline çevrilmiş
  "Something went wrong." yazar. İki prop da sinyal ya da erişimci olabilir; tek bir ErrorBox bir sorgunun son hatasını
  izleyebilir.
- Metin bir `<p class="m-errorbox-text">` içine HTML olarak değil metin olarak konur; hata mesajı sayfaya işaretleme
  enjekte edemez.
- `title`, Alert'in başlık satırında `.m-errorbox-title` içinde çizilir.
- `retry`, metnin altına küçük, ikincil bir Button (`.m-errorbox-retry`) ekler; tıklama fonksiyonunu çağırır. ErrorBox
  onu beklemez ya da dönen gösterge göstermez: yeniden deneme zaman alıyorsa çevredeki kod yeniden bir Loader
  göstermelidir.
- Kutunun tamamı danger metin rengini korur; kapatma düğmesi yoktur, çünkü hata içerik yüklenene kadar kalır.

## Prop'lar

- `error` — hata: bir `Error`, `message` alanı olan herhangi bir nesne, bir metin ya da bunlardan birini döndüren
  erişimci.
- `message` — `error` boşken (`null` / `undefined`) kullanılacak metin. Varsayılan "Something went wrong." yerine
  geçer.
- `title` — kalın ilk satır ("Faturalar yüklenemedi"); metin, düğüm ya da erişimci.
- `retry` — bir fonksiyon; verilirse Retry düğmesi görünür ve onu çağırır.
- `retryLabel` — Retry düğmesinin içeriği: metin, düğüm ya da erişimci. Varsayılan "Retry" (çevrilir).
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { ErrorBox, Loader } from "march/ui";
import { query } from "march/data";

function Invoices(props: { api: { invoices(o: { signal: AbortSignal }): Promise<{ id: string; total: string }[]> } }) {
  const invoices = query(({ signal }) => props.api.invoices({ signal }));
  return <section>
    <If when={invoices.error()}>
      {/* the error's message is shown as text; Retry runs the query again */}
      <ErrorBox title="Could not load the invoices" error={invoices.error()} retry={() => invoices.refetch()} />
      <Else>
        <If when={invoices.loading()}>
          <Loader text="Loading invoices…" />
          <Else>
            <ul><For each={invoices() ?? []} key="id">{(i) => <li>{i().total}</li>}</For></ul>
          </Else>
        </If>
      </Else>
    </If>
  </section>;
}
```

```tsx
// a friendlier text than the raw error, and a button label that says what happens
<ErrorBox message="We could not reach the server." retry={reconnect} retryLabel="Reconnect" />
```

## Erişilebilirlik ve klavye

Kök `role="alert"` taşır; ekran okuyucu kutu belirdiği anda başlığı ve mesajı okur. Mesaj bir paragrafta düz metindir.
Retry düğmesi okuma sırasında metinden sonra gelen yerel bir düğmedir: Tab ile ulaşılır, Enter ya da Boşluk ile
basılır. Odağı ona taşımak sana kalmıştır; bunu yalnızca hata, kullanıcının çalıştığı öğenin yerini aldıysa yap.

## Sık yapılan hatalar

- `message` alanı olmayan bir nesne (bir JSON hata gövdesi) vermek: kutu onun JSON'unu gösterir; insanların okuması
  gereken bu nadiren olur. `error={body.detail}` ver ya da önce bir `Error`'a çevir.
- Ham teknik mesajı herkese göstermek ("TypeError: Failed to fetch"): `message`'a insanca bir cümle yaz, hatayı kendin
  kaydet.
- Retry'ın ilerleme göstermesini beklemek: yalnızca fonksiyonunu çağırır. Loader'ı sorgunun yükleniyor durumu geri
  getirsin.
- Uyarılar için ErrorBox kullanmak: `role="alert"` ekran okuyucunun sözünü her seferinde keser. Başka tonda bir Alert
  kullan.
