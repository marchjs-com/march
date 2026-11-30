`DevicePicker`, önizlemenin hangi cihazda yapılacağını seçtiren bir paneldir. Bütün **DevicePreview** kataloğunu ve
kullanıcının kendi cihazlarını bölümler halinde (telefonlar, tabletler, masaüstü ve ekranlar, benimkiler) listeler; her
cihaz gerçek oranlarındaki küçük bir siluet, CSS boyutu ve piksel oranıyla bir düğmedir. Listenin üstünde bir arama
alanı, grup sekmeleri, isteğe bağlı dikey / yatay anahtarı, isteğe bağlı "Panele sığdır" seçeneği ve kendi cihazını
yapman için bir form açan düğme durur; yaptığın cihaz bu tarayıcıya kaydedilir.

## Ne zaman kullanılır

- Bir **DevicePreview**'in yanında, kullanıcı cihazı değiştirebilsin diye; ikisi tek bir değeri paylaşır.
- Bir araç çubuğunda: bir **Popover**'ın içine koy (açılır liste değil, bir paneldir; MarchIDE'nin önizlemesi böyle
  yapar).
- Yalnızca kısa, sabit bir seçim ("Telefon / Tablet / Masaüstü"): üç kimlikli bir **Segmented** daha hafiftir.
- Cihazı koddan yapmak: **addDevice()**; kendin listelemek: **allDevices()**.

## Nasıl çalışır

Değer bir cihaz kimliğidir (`"iphone-15"`, `"my-kiosk"`) ya da "Panele sığdır" için `""`. Her March form denetimi gibi
çalışır: `bind:value={$id}` (iki yönlü), `value` olarak bir sinyal nesnesi ya da `value` ile `onChange`. Bir cihaza
basmak kimliğini yazar ve `onChange(id)`'yi çağırır; basılan seçili gösterilir.

Yazdıkça liste yeniden süzülür: sorgu adı ve boyutu eşler (`"390"`, `"1920x1080"`, `"ipad"`), Türkçeye uygun küçük
harfle. Grup sekmeleri Tümü, Telefon, Tablet, Masaüstü ve kullanıcının kendi cihazı varsa Benim'i gösterir. Bölümler
ihtiyaç duydukları yüksekliği alır; liste kendi kendine kaydırmaz, bu yüzden seçiciyi üst öğesi kayabilen bir yere koy.

"Kendi cihazın" formu 400 × 860 px, piksel oranı 3, tür Telefon, dokunmatik açık ile başlar; tür seçmek dokunmatik
anahtarını sıfırlar (telefon ve tablette açık). Kaydet, türe uygun köşe yarıçapı ve kamerayla `addDevice`'ı çağırır,
Benim grubuna geçer ve yeni cihazı seçer. Kendi cihazlarında bir silme düğmesi vardır; seçili olanı silmek değeri `""`
yapar.

## Prop'lar

- `value` / `bind:value` — seçili cihaz kimliği; `""` "Panele sığdır" demektir. `onChange(id)` her seçimi bildirir.
- `landscape` — bir değer ya da `bind:landscape`. Verilince Dikey / Yatay anahtarı görünür, siluetler ve boyutlar döner.
  Sinyal nesnesine anahtar da yazar (aynı sinyal nesnesini DevicePreview'e de ver); düz değer yalnız görünümü sürer.
- `fit` — `true` üst satırda bir "Panele sığdır" düğmesi (değeri `""`) gösterir; bir metin verirsen düğmenin yazısı olur.
- `devices` — gösterilecek liste. Varsayılan: katalog ve kullanıcının kendi cihazları (`allDevices()`). Reaktif.
- `group` — ilk gösterilen grup: `"all"` (varsayılan), `"phone"`, `"tablet"`, `"desktop"`, `"mine"` ya da sekmeleri
  dışarıdan yönetmek için bunun bir sinyali.
- `search` — `false` arama alanını gizler. Varsayılan `true`.
- `create` — `false` "Kendi cihazın" düğmesini ve formunu gizler. Varsayılan `true`.
- `label` — listenin erişilebilir adı. Varsayılan "Devices" (çevrilir: "Cihazlar").
- `class` — köke (`.m-dpick`) eklenen sınıf.

## Örnek

```tsx
import { DevicePicker, DevicePreview, Popover, Button } from "march/ui";
import { signal, If, Else } from "march";

function PreviewToolbar() {
  let $device = "iphone-15";
  // a signal object: the picker's switch and the preview's rail both write it
  const landscape = signal(false);
  return <div class="preview">
    <Popover trigger={<Button size="sm">Device</Button>} width="lg">
      <DevicePicker bind:value={$device} landscape={landscape} fit="Full width" />
    </Popover>
    {/* "" is "fit the panel": no device frame, the page fills the space */}
    <If when={$device}>{(id) => <DevicePreview device={id} landscape={landscape} controls><Site /></DevicePreview>}
      <Else><Site /></Else>
    </If>
  </div>;
}
```

## Erişilebilirlik ve klavye

Her cihaz, erişilebilir adı olan bir listenin içinde yerel bir düğmedir; seçilen seçili olarak işaretlenir. Gruplar ve
yön Segmented denetimleridir: Tab ile ulaşılır, ok tuşları seçimi taşır. Arama alanı etiketli bir arama kutusudur.
Formdaki her alanın görünür bir etiketi vardır; kendi cihazının silme düğmesinin adı "<ad> cihazını sil"dir.

## Sık yapılan hatalar

- Yalnızca `value={$device}` yazmak: seçici okur ama geri yazamaz. `bind:value={$device}` kullan ya da
  `onChange={(id) => $device = id}` ekle.
- Düz `landscape={$land}` verip anahtarın `$land`'i değiştirmesini beklemek: düz değer yalnız okunur. Anahtar geri yazsın
  istiyorsan `bind:landscape={$land}` ya da bir `signal(false)` nesnesi kullan.
- Kioskı Masaüstü sekmesinde aramak: Masaüstü sekmesi `kind: "desktop"` yanında `"screen"`
  cihazlarını da içerir; Tümü altında "Masaüstü ve ekranlar" bölümünde dururlar.
