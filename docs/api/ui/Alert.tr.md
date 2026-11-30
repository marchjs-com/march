`Alert`, sayfada kalıcı duran bir mesaj gösterir; sayfa değişene ya da kullanıcı kapatana kadar yerinde kalır:
"Deneme süren 3 gün sonra bitiyor", "İçe aktarma 2 uyarıyla tamamlandı", "Bu proje salt okunur". Mesajı beş tondan
biriyle (`info`, `success`, `warn`, `danger`, `neutral`) çizer; her tonun kendi renkli zemini, çerçevesi ve ikonu
vardır. İstersen kalın bir başlık, bir sonraki adım (bir düğme ya da `action()`) ve mesajı kapatan bir × düğmesi
eklersin. `Notice` aynı fonksiyonun başka bir adıdır.

## Ne zaman kullanılır

- Sayfadaki bir yere ait, kullanıcı okurken ya da çalışırken görünür kalması gereken mesaj: **Alert**.
- Birkaç saniye görünüp kendiliğinden kaybolan kısa onay ("Kaydedildi", "Bağlantı kopyalandı"): **toast** kullan
  (senin yerine yüzen bir yığında yükseltilmiş bir Alert çizer).
- Yüklenemeyen içeriğin yerinde "Yeniden dene" düğmeli hata: **ErrorBox** (danger tonunda, `Error` nesnesi ve yeniden
  deneme fonksiyonu için hazır bağlanmış bir Alert).
- Henüz içinde hiçbir şey olmayan ekran ya da liste: **Empty**.
- Devam etmeden önce verilmesi gereken bir karar ("12 dosya silinsin mi?"): Alert değil, onay **Dialog**'u.
- Bir kelimenin yanındaki küçük durum işareti ("Beta" etiketi, bir sayı): **Badge** ya da **StatusDot**.

## Nasıl çalışır

`Alert` bir kez çalışır. İçinde tek bir sinyal tutar: "gösteriliyor". Bu doğru olduğu sürece `<div class="m-alert">`
sayfadadır; × düğmesi onu yanlışa çevirince elementin tamamı kaldırılır ve `onDismiss` çağrılır. Kapatılan bir Alert
kendiliğinden geri gelmez: yeniden görünmesi gerekiyorsa (yeni sürüm, yeni hata) onu tekrar çiz, örneğin bir `<If>`
altında.

- `tone` düz değer, erişimci ya da sinyal alır (JSX'te `tone={$failed ? "danger" : "info"}` zaten canlıdır, çünkü
  prop'lar getter'dır). Değişince ton sınıfı (`m-alert-<tone>`), renkler, ARIA rolü ve varsayılan ikon birlikte
  güncellenir.
- Rol tondan gelir: `danger` ve `warn` `role="alert"` alır (ekran okuyucu hemen okur), diğerleri `role="status"`
  (okuyucu boşalınca okunur). `role` bu seçimi ezer.
- `title` ve `class` da erişimci olabilir. `title`, gövdenin üstünde `<strong class="m-alert-title">` olarak çizilir.
- Gövde, verdiysen `body`, vermediysen alt öğelerdir (children).
- `action`, `.m-alert-action` içine çizilir. Düz düğümler olduğu gibi yerleşir; `action()` nesneleri küçük
  ActionButton'a dönüşür, böylece yetki kontrolü, onay ve bekleme durumu da onlarla gelir. Liste bir sinyal olabilir.
- `actionPlacement`, `dismissable` ve kendi verdiğin `icon` bir kez, Alert oluşturulurken okunur.

## Prop'lar

- `tone` — `"info"` (varsayılan), `"success"`, `"warn"`, `"danger"` ya da `"neutral"` (gri zemin). Değer ya da
  erişimci.
- `title` — kalın ilk satır; metin, düğüm ya da erişimci. Tek satırlık mesajda verme.
- `body` / `children` — mesajın kendisi. İkisi de verilirse `body` kazanır.
- `icon` — boş bırakılırsa tonun ikonu çizilir (bilgi dairesi, onay dairesi, üçgen, uyarı dairesi; `neutral` bilgi
  dairesini kullanır) ve canlı tonu izler. `march/icons`'tan bir ikon nesnesi ya da herhangi bir düğüm onun yerini
  alır; `null` ikonu gizler.
- `action` — sonraki adım: tek düğüm, düğüm listesi ya da `action()` nesneleri (küçük düğmeler olarak çizilir).
- `actionPlacement` — `"end"` (varsayılan): eylemler metnin sağında, × düğmesinden önce durur; yer kalmazsa metnin
  altına kayar. `"below"`: metnin altında, ana sütunun içinde.
- `dismissable` — `true` × düğmesini (bir IconButton) ekler. Varsayılan `false`.
- `dismissLabel` — × düğmesinin erişilebilir adı. Varsayılan "Dismiss", uygulamanın diline çevrilir.
- `dismissIcon` — × düğmesinde × glifi yerine gösterilecek ikon nesnesi ya da düğüm.
- `onDismiss` — Alert kaldırıldıktan sonra çağrılır.
- `variant` — `"soft"` (varsayılan): tonun renkli dolgusu. `"raised"`: yüzen bir katmanın yüzeyi ve gölge; ton yalnızca
  ikonu boyar. Bildirimler (toast) bunu kullanır.
- `role` — tonun seçtiği yerine bir ARIA rolü (örneğin araya girmemesi gereken bir uyarı için `"status"`).
- `partClass` — `{ icon, body, dismiss }`: bu parçalara eklenecek sınıflar; parçaları kendisi biçimleyen bir ev
  sahibi bileşen için.
- `class` — köke eklenen sınıflar.
- `m:color` (ortak prop) — Alert'i ton renkleri yerine bir tema renk belirteciyle (`"brand-purple"`) boyar.

## Olaylar

Tek olay `onDismiss()`'tir: × düğmesi Alert'i kaldırdıktan sonra bir kez tetiklenir. Eylem düğmelerindeki tıklamaları
o düğmeler karşılar (senin düğümündeki `onClick` ya da `action()`'ın kendi çalışması).

## Örnek

```tsx
import { Alert, Button, action } from "march/ui";
import { sparkles } from "march/icons";

function BillingNotices(props: { daysLeft: number; retryPayment: () => Promise<void> }) {
  let $paymentFailed = true;
  // an action() object: it renders as a small button and shows its own pending state
  const retry = action("Retry payment", async () => {
    await props.retryPayment();
    $paymentFailed = false;
  });
  return <div class="notices">
    {/* props are live getters: tone, title and action follow the signal
        (danger with role="alert" while it fails, success afterwards) */}
    <Alert tone={$paymentFailed ? "danger" : "success"} title={$paymentFailed ? "Payment failed" : "Paid"}
      action={$paymentFailed ? [retry] : []}>
      Your card was declined on 28 November.
    </Alert>
    {/* a dismissable reminder; the × button is labelled for screen readers */}
    <Alert tone="warn" dismissable dismissLabel="Hide trial reminder" onDismiss={() => console.log("hidden")}>
      Your trial ends in {props.daysLeft} days.
    </Alert>
    {/* a brand-coloured announcement with its own icon and the action under the text */}
    <Alert m:color="brand-purple" icon={sparkles} title="New" actionPlacement="below"
      action={<Button size="sm" href="/changelog">What changed</Button>}>
      Dark theme is here.
    </Alert>
  </div>;
}
```

## Erişilebilirlik ve klavye

`danger` ve `warn` tonları `role="alert"` alır: ekran okuyucu onları belirdikleri anda okur, bu yüzden yalnızca dikkat
isteyen durumlarda kullan. Diğer tonlar `role="status"`'tür ve okuyucu boşalınca okunur. Sayfa ilk açıldığında zaten
orada olan bir uyarı genellikle duyurulmaz; sonradan beliren duyurulur. İkon süs amaçlıdır (`aria-hidden`); anlam
metindedir, yalnızca renkte değil. Eylemler Tab sırasında metinden sonra gelen sıradan düğmelerdir; ardından adını
`dismissLabel`'dan alan × düğmesi gelir. Ton renkleri her temada metin karşıtlığını korur.

## Sık yapılan hatalar

- Kapatılmış bir Alert'in bir prop değişince geri geleceğini sanmak: kapatmak onu kalıcı olarak kaldırır. `<If>`
  (ya da anahtarlı bir `<For>`) içine koy ve yenisini çiz.
- Her mesaj için `danger` kullanmak: her biri ekran okuyucunun sözünü keser. Bilgi için `info` ya da `neutral` kullan.
- `actionPlacement` ya da `dismissable`'a sinyal vermek: bunlar bir kez okunur. Gerekiyorsa farklı bir Alert çiz.
- Tek bir renk için kendi renkli `<div>`'ini yazmak: Alert'e `m:color="brand-orange"` ver.
- Geçici bir "Kaydedildi" mesajını Alert ve zamanlayıcıyla kurmak: bunun yerine `toast` çağır; süreyi, yığını ve
  duyuruyu o halleder.
