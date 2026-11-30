`DevicePreview` içeriğini gerçek bir cihazda nasıl görünüyor ve nasıl hissettiriyorsa öyle gösterir. Kamerasıyla (Dynamic
Island, delik ya da çentik), durum çubuğu ve ana ekran çizgisiyle bir telefon ya da tablet gövdesi, ya da başlık çubuğu
ve adres alanıyla bir masaüstü tarayıcı penceresi çizer; cihazın gerçek ekran boyutunda (CSS pikseli), dik ya da yan
çevrilmiş olarak. Dokunmatik bir cihazda fare parmağa dönüşür: içerik gerçek dokunma ve işaretçi olayları alır,
sürükleme fırlatmayla kaydırır, uzun basma bağlam menüsünü açar. İsteğe bağlı kumanda ile cihazı sallayabilir, eğebilir,
çevrimdışı yapabilir, pilini azaltabilir, uygulamayı arka plana alabilir ya da ekran klavyesini açabilirsin; içerik
gerçek bir telefonun göndereceği tarayıcı olaylarının aynısını alır.

## Ne zaman kullanılır

- Kullanıcıların telefon olmadan mobil düzeni görmesi gereken bir site oluşturucu, bileşen galerisi ya da IDE önizlemesi.
- Dokunma kodunu (kaydırmalı listeler, çekip yenileme, kıstırıp yakınlaştırma) ya da cihaz olaylarını
  (`online`/`offline`, `visibilitychange`, `devicemotion`) fareyle denemek.
- Cihazı kullanıcıya seçtirmek: yanına bir **DevicePicker** koy ve kimliği paylaştır.
- Cihaz görünümü olmadan, yalnızca çekmece ve pencereleri içinde tutan bir kutu: **OverlayScope** (DevicePreview'in
  ekranı da odur).
- Kendi çiziminde yalnızca boyut lazımsa: **DEVICES** / **deviceById()**'yi oku.

## Nasıl çalışır

Bileşen bir kez çalışır. Her reaktif prop (`device`, `landscape`, `touch`, `src`, `label`, `time`, `controls` …)
bağlamaların içinde okunur; değişince gövde yerinde güncellenir: yeni bir `device` boyutu, köşeleri ve kamerayı
değiştirir, çevirme gövdeyi yeni yöne hareketle döndürür.

- **Ekran** bir `OverlayScope`'tur: içeriğinin açtığı çekmeceler, pencereler, menüler ve bildirimler sayfanın üstünde
  değil, cihazın içinde açılır.
- **Alt öğeler ya da `src`.** `src` yokken alt öğeler aynı belgede ekrana çizilir. `src` varken ekranda o adresin bir
  `<iframe>`'i durur (yalnızca aynı kaynaktan adresler; başka biri `about:blank` olur): oradaki sayfa gerçek görüntü
  alanı, gerçek kaydırma ve gerçek medya sorguları alır; parmaklar ve cihaz olayları her yüklemeden sonra yeniden
  bağlanır.
- **Parmaklar.** Dokunma açıkken ekran üstündeki fare olayları durdurulur, yerine `TouchEvent` ve `pointerType: "touch"`
  taşıyan `PointerEvent` gönderilir. Shift + sürükleme aynalanmış iki parmak kullanır (kıstırma, döndürme); `fingers`
  (1–3) o kadar parmağı yan yana yürütür. Hareket etmiş bir sürükleme ayrıca tıklama üretmez.
- **Cihaz değerleri.** `navigator.onLine`, `document.hidden` / `visibilityState`, `navigator.getBattery()`,
  `devicePixelRatio`, `screen.orientation.type` / `angle` ve `window.orientation` cihazın durumuyla yanıt verir. `src`
  yokken bunlar sayfanın kendisinde değiştirilir; `scope` vermezsen her çağıran için.
- **Sığdırma.** `fit` açıkken (varsayılan `true`) cihaz bulunduğu yerin genişliğine ve makul bir yüksekliğe küçültülür
  (asla büyütülmez); yer boyut değiştirince yeniden sığdırılır.
- **Temizlik.** Saat zamanlayıcısı, olay şeridinin zamanlayıcıları, parmak dinleyicileri ve bütün değer değişiklikleri
  önizleme sayfadan çıkınca kaldırılır.

## Prop'lar

- `device` — bir katalog kimliği (`"iphone-15"`, varsayılan; bkz. **DEVICES**), **addDevice()**'tan bir kimlik ya da
  bir `DeviceSpec` nesnesi. Bilinmeyen kimlik iPhone 15'e döner. Reaktif.
- `landscape` — `true` cihazı yan çevirir. İki yönlü kullanım için bir sinyal nesnesi (`signal()`) ver: kumandanın
  çevir düğmesi ona yazar. Bir işlev (`() => $land`) senin değerini tek yönlü izler.
- `touch` — fare parmak gibi davranır. Varsayılan: cihazın kendisi (telefon, tablet ve `touch: true` olanlar).
- `fingers` — bir sürüklemenin kaç parmak kullandığı, `Signal<number>` (1–3); kumandanın el düğmesi bunu döndürür.
- `fit` — `true` (varsayılan): genişliğe ve en çok `fitHeight` yüksekliğe sığdır; `"contain"`: kapsayıcının hem
  genişliğine hem yüksekliğine sığdır; `false`: hep gerçek boyut. Bir kez okunur.
- `fitHeight` — sığdırılan cihazın alabileceği en büyük yükseklik, px. Varsayılan: pencere yüksekliği − 160, en az 480.
- `src` — alt öğeler yerine bir iframe'de gösterilen, aynı kaynaktan bir adres.
- `controls` — `true` kumandayı gösterir: çevir, parmaklar, hareketler, salla, eğ, çevrimdışı, pil, arka plan, klavye
  (masaüstünde salla, eğ ve klavye gizlidir). Varsayılan `false`.
- `events` — atılan her olayı bir an cihazın altında gösterir. Varsayılan: `controls` açıkken açık.
- `keyboard` — `"auto"` (varsayılan: dokunmatik cihazda bir metin alanı odak alınca açılır), `true` (hep açık) ya da
  `false`. Klavye Türkçe Q düzenindedir ve bir rakam sayfası vardır; odaktaki alana yazar ve `input` olayları atar;
  ↵ formu gönderir ya da textarea'da yeni satır ekler.
- `statusBar` — `true` (varsayılan), `false` ya da yerine kendi düğümün. Masaüstünde gösterilmez.
- `time` — durum çubuğundaki saat metni (`"9:41"`). Varsayılan: şimdiki saat, 30 saniyede bir yenilenir.
- `homeIndicator` — `false` alttaki çizgiyi gizler. `camera` — `false` kamera kesiğini gizler.
- `address` — masaüstü penceresinin adres çubuğundaki metin. Varsayılan: sayfanın alan adı.
- `label` — cihazın erişilebilir adı. Varsayılan: "<cihaz adı> önizlemesi" (çevrilir).
- `scope` — içerik sayfayı paylaşırken (`src` yok) cihaz değerlerini hangi çağıranların göreceğini sınırlayan bir
  `CallScope` (`(stack) => boolean`): `(stack) => /blob:/.test(stack)` yalnızca blob: modüllerinden yüklenen kodu
  etkiler.
- `ref` — kurulumda bir kez `{ play(gesture), shake(), sensors() }` alır. `src` sayfası yüklenene kadar `sensors()`
  `null` döner.
- `class` — cihaz gövdesine (`.m-device`) eklenen sınıf.

## Olaylar

`onEvent(name, detail?)` cihazın attığı her olayda çağrılır: `"touch"` (hareketle, ör. `"swipe"`, `"long press"`),
`"online"`, `"offline"`, `"visibilitychange"`, `"levelchange"`, `"chargingchange"`, `"deviceorientation"`,
`"devicemotion"` ve `"orientationchange"`. İçeriğin kendisi gerçek DOM olaylarını alır.

## Örnek

```tsx
import { DevicePreview, DevicePicker, Button, type DeviceApi } from "march/ui";
import { signal, For } from "march";

function CheckoutPreview() {
  let $device = "iphone-15";
  // a signal object, so the rail's turn button and the picker can both write it
  const landscape = signal(false);
  let $log: string[] = [];
  let device: DeviceApi | undefined;
  return <div class="preview-page">
    <DevicePicker bind:value={$device} landscape={landscape} />
    <DevicePreview device={$device || "iphone-15"} landscape={landscape} controls time="9:41"
      ref={(api) => { device = api; }}
      onEvent={(name, detail) => { $log = [...$log.slice(-9), detail ? `${name}: ${detail}` : name]; }}>
      <Checkout />
    </DevicePreview>
    {/* plays a gesture with visible fingers, as if a person did it */}
    <Button on:click={() => device?.play("swipe-up")}>Play a swipe up</Button>
    <ul><For each={$log}>{(line) => <li>{line()}</li>}</For></ul>
  </div>;
}
```

## Erişilebilirlik ve klavye

Cihaz, `label` ile adlandırılmış bir `group`'tur. Durum çubuğu, pencere çubuğu, klavye, kamera ve parmak izleri
süslemedir ve yardımcı teknolojiden gizlenir. Kumanda, etiketli ikon düğmelerinden (çevir, parmaklar, hareketler menüsü,
salla, eğim ve pil açılır pencereleri, çevrimdışı, arka plan, klavye) oluşan dikey bir `toolbar`'dır ve Tab ile
ulaşılır. Olay şeridi kibar (polite) bir canlı bölgedir. Ekranın içinde klavye kullanımı değişmez: Tab ve yazma içeriğe
doğrudan ulaşır. Çevirme, sallama ve fırlatma hareket motorunda çalışır; azaltılmış hareket ve genel hız ayarı uygulanır.

## Sık yapılan hatalar

- `landscape={$land}` yazıp `$land`'i izlemesini beklemek: prop bugün kurulumda bir kez okunur, yalnızca ilk değer
  sayılır. Bir `signal()` nesnesi ya da tek yönlü canlı değer için `landscape={() => $land}` ver.
- `src`'yi başka bir siteye yöneltmek: farklı kaynaktan adresler `about:blank` ile değiştirilir. Kendi sayfalarını
  göster ya da içeriği alt öğe olarak çiz.
- Dokunmatik cihazda içerikte fare olayları beklemek: durdurulurlar. Gerçek telefondaki gibi `pointer*` ya da `touch*`
  olaylarını dinle ya da `touch={false}` ver.
- Önizleme `src` olmadan daha büyük bir uygulamanın içindeyken `scope`'u boş bırakmak: cihaz çevrimdışıyken ya da arka
  plandayken `navigator.onLine` ve diğer değerler bütün sayfa için değişir.
