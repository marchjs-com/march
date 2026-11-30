`ImageCropper`, bir görseli kullanmadan önce kırpmayı, yakınlaştırmayı, döndürmeyi ve aynalamayı sağlar: avatar, kapak
fotoğrafı, ürün resmi. Görünümün ortasında sabit bir çerçeve durur; görsel onun altında hareket eder. Bileşen görünümü,
bir en-boy oranı seçiciyi, döndür / aynala / sıfırla düğmelerini, yakınlaştırma ve açı kaydırıcılarını ve sonucun boyutunu
gösteren canlı bir önizlemeyi çizer. Sonuç küçük bir API ile (`toBlob`, `toCanvas`) okunur, böylece kırpılmış pikselleri
yükleyebilirsin; kırpmanın kendisi bağlayabileceğin, saklayıp geri yükleyebileceğin düz bir nesnedir (`CropState`).

## Ne zaman kullanılır

- Bir resmi uygulamanın istediği biçime (kare profil fotoğrafı, 16:9 afiş) döndürme ve yakınlaştırmayla kırpmak:
  **ImageCropper**.
- Yalnızca bir görseli göstermek (sığdırma, tembel yükleme): **Picture**.
- Önce dosyayı seçtirmek: **FileUpload**; seçilen dosyanın `blob:` URL'sini ImageCropper'ın `src`'sine ver.
- Sunucuda ya da sabit kurallarla kırpmak (hep ortadan 400 px cover): arayüz gerekmez; `cropToCanvas` ya da sunucu kodu
  kullan.

## Nasıl çalışır

`ImageCropper` bir kez çalışır ve bir Card döndürür. Kırpma bir `CropState`'tir: `{ zoom, rotate, flip, x, y, aspect, w,
h }` (bkz. `DEFAULT_CROP`). March'ın olağan kontrol modelini izler: `bind:value={$crop}` ya da `value` ile `onChange`.
Değer vermezsen kendi durumunu `DEFAULT_CROP`'tan başlayarak tutar. Dışarıdan verdiğin değer mevcut duruma karıştırılır.

- **Geometri.** Çerçevenin merkezi sabittir. Görsel her zaman **her açıda çerçeveyi kaplayacak** biçimde ölçeklenir: zoom
  1, bunu sağlayan en küçük ölçektir (`coverScale`) ve kaydırma sınırlanır (`clampPan`), yani boş alan görünemez. `zoom`
  1 ile `maxZoom` (varsayılan 4) arasındadır. `x` ve `y`, görselin merkezden kayması olup çerçeve birimiyle ölçülür.
- **Çerçeve ve oran.** Çerçeveyi yeniden boyutlandırmak için bir köşe tutamacını sürükle (görünümün %15'i ile %100'ü
  arasında; sabit oranda eşit büyür). Oran satırı Serbest, 1:1, 4:3, 16:9, 3:4, 9:16 sunar. `aspect` prop'unu vermek
  oranı sabitler ve satırı gizler; `aspects` seçenekleri değiştirir (`{ label, value }`, `value: null` serbest) ya da
  `false` ile gizler.
- **Girdi.** Kaydırmak için görseli sürükle; fare tekerleği yakınlaştırır; düğmeler 90° döndürür, aynalar ve sıfırlar
  (Sıfırla oranı korur); kaydırıcılar zoom'u ve ince bir açıyı (-45° ile 45°, en yakın çeyrek turun üzerine) ayarlar.
- **Önizleme.** Küçük bir tuval (240 px genişlik) kırpma her değiştiğinde, geciktirilerek yeniden çizilir; altındaki
  "640 × 480 px" gibi yazı sonucun kaç kaynak piksel içerdiğini söyler.
- **Sonuç.** `{ toCanvas(width?), toBlob(type?, quality?, width?), reset() }` almak için `api={(c) => cropper = c}` ver.
  `toBlob` varsayılan olarak `"image/png"` üretir; varsayılan genişlik, çerçeve boyunca görselin gerçek çözünürlüğüdür
  (4096 ile sınırlı). Görsel yüklenmeden ikisi de `null` döndürür. API, bileşen oluşturulduktan hemen sonra verilir.
- **Görsel kaynağı.** `<img>` `crossorigin="anonymous"` ile yüklenir: aynı kökenden bir URL, `data:` / `blob:` URL'si ya
  da CORS başlığı gönderen bir sunucu kullan; yoksa tuval kirlenir ve `toBlob` başarısız olur.
- **Salt okunur.** `readonly` ya da `disabled` kaydırmayı, yakınlaştırmayı, tuşları ve düğmeleri engeller.

## Prop'lar

- `src` — görsel URL'si (zorunlu).
- `alt` — görselin açıklaması; kırpma alanının erişilebilir adına eklenir.
- `value` / `bind:value` / `onChange` — `CropState`.
- `aspect` — sabit genişlik / yükseklik oranı (`1`, `16 / 9`); `null` serbest demektir. Oran satırını gizler.
- `aspects` — kendi oran seçeneklerin ya da satırı gizlemek için `false`.
- `maxZoom` — en yüksek yakınlaştırma; varsayılan 4. Düşürmek mevcut zoom'u geri çeker.
- `preview` — `false` canlı önizlemeyi kaldırır.
- `size` — `false` "G × Y px" yazısını gizler.
- `grid` — `false` çerçevedeki üçte bir ızgarasını kaldırır.
- `hint` — `false` tuş ipucunu görsel olarak gizler (ekran okuyucular için kalır).
- `tools` — `true`, `false` ya da tutulacak `"rotateLeft" | "rotateRight" | "mirror" | "reset"` listesi.
- `sliders` — `true`, `false` ya da `["zoom"]` / `["angle"]`.
- `api` — `ImageCropperApi`'yi alır.
- `labels` — kendi metinlerin: `cropper`, `area`, `role`, `hint`, `free`, `aspect`, `rotateLeft`, `rotateRight`,
  `mirror`, `reset`, `zoom`, `angle`, `result`.
- `disabled`, `readonly`, `class` — olağan kontrol prop'ları.

## Örnek

```tsx
import { ImageCropper, Button, DEFAULT_CROP } from "march/ui";
import type { ImageCropperApi } from "march/ui";

export function AvatarEditor(props: { src: string; onDone: (file: Blob) => void }) {
  // A square crop; the state could be saved and restored later
  let $crop = { ...DEFAULT_CROP, aspect: 1 };
  let cropper: ImageCropperApi | undefined;

  const save = async () => {
    // A 512 px wide WebP of exactly what is inside the frame
    const blob = await cropper?.toBlob("image/webp", 0.9, 512);
    if (blob) props.onDone(blob);
  };

  return (
    <>
      <ImageCropper src={props.src} alt="Profil fotoğrafı" bind:value={$crop} aspects={false} maxZoom={6} api={(c) => (cropper = c)} />
      <Button variant="primary" on:click={save}>Avatarı kaydet</Button>
    </>
  );
}
```

## Erişilebilirlik ve klavye

Kırpma alanı, rol açıklaması ("cropper") olan ve `aria-describedby` ile bir tuş ipucuna bağlanan odaklanabilir bir
gruptur. Odaktayken: ok tuşları çerçevenin %1'i kadar kaydırır (Shift: %5), `+` / `=` ve `-` yakınlaştırır, `[` ve `]`
1° döndürür, `R` ve Shift+`R` iki yöne 90° döndürür, `F` aynalar. Düğmelerin adları vardır (`labels`), aynala bir
anahtardır (`aria-pressed`) ve kaydırıcıların etiketi vardır. Köşe tutamaçları yalnız imleç içindir (`aria-hidden`);
klavye kullanıcıları çerçeveyi oran seçenekleriyle değiştirir.

## Sık yapılan hatalar

- CORS olmadan başka kökenden görsel kullanıp `toBlob` çağırmak: güvenlik hatası fırlatır. Görseli blob olarak getir ya
  da bir vekilden geçir.
- Görsel yüklenmeden `toBlob` beklemek: `null` ile çözülür.
- `CropState`'i saklayıp başka bir görsele uygulamak: sayılar o görselin çerçevesinin kesirleridir; kaynak değişince
  sıfırla.
- `aspect` verip yine de oran satırı beklemek: sabit `aspect` seçenekleri gizler.
