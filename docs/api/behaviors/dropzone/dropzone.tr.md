`dropzone(el, options)`, bir öğenin masaüstünden **üzerine sürüklenen dosyaları** (ve istenirse yapıştırılan dosyaları)
kabul etmesini sağlar. İşin ince kısımlarını halleder: işaretçi alt öğelerden geçerken titremeyen "dosyalar üstümde"
vurgusu, sürüklenen metin ve bağlantıları yok sayma, `<input accept>` gibi türe göre süzme ve hangi dosyaların
reddedildiğini bildirme. Her zamanki "Dosya seç" düğmesinin yerini almaz: klavye ve tıklama bileşeninizde kalır.

## Ne zaman kullanılır

- Yükleme alanı, avatar bırakma hedefi, "görselleri buraya bırak" düzenleyicisi: **dropzone()**.
- Dosyaları iletişim kutusuyla seçmek: bir dosya girdisi (aynı `accept` metniyle).
- Uygulamanız *içinde* öğe sürüklemek (kart, satır): `draggable()`.

## Nasıl çalışır

`dropzone`, `el`'e `dragenter`, `dragover`, `dragleave`, `drop` (ve etkinse `paste`) dinleyicileri ekler ve temizleme
fonksiyonunu döndürür.

- Yalnız **dosya** taşıyan sürüklemeler sayılır; sürüklenen bağlantıya ya da seçime dokunulmaz, tarayıcının varsayılanı
  kalır.
- Alt öğelere girip çıkmak çok olay üretir; bunlar sayılır, böylece `onOver(true)` dosyalar bölgenin üstüne ilk
  geldiğinde bir kez, `onOver(false)` ayrıldıklarında ya da bırakıldıklarında bir kez çağrılır. `is-drop-over` sınıfı
  öğede aynı anlarda açılıp kapanır; kod yazmadan CSS ile biçimlendirebilirsiniz.
- Bırakmanın varsayılanı (tarayıcının dosyayı açması) engellenir, imleç "kopyala" gösterir.
- `accept`, `<input accept>` sözdizimini kullanır, virgülle ayrılır: `image/*`, `.pdf`, `text/csv`. Eşleşme büyük/küçük
  harfe duyarsızdır; uzantılar dosya adının sonuyla, `tür/*` MIME önekiyle, diğerleri tam olarak karşılaştırılır. Boş
  ya da verilmemiş `accept` hepsini kabul eder. Eşleşenler `onFiles(files)`, diğerleri `onReject(files)` işleyicisine gider.
- `single: true` yalnız ilk kabul edilen dosyayı iletir.
- `paste: true` odak bölgenin içindeyken panodan gelen dosyaları da alır (düzenleyiciye yapıştırılan ekran görüntüsü).
  Bölgenin yapıştırma olaylarını alması için genellikle `tabindex="0"` gerekir.
- `disabled()` — her şeyi duraklatmak için true döndürün (vurgu yok, dosya yok, bırakmalar yok sayılır).

`File` nesnelerinin türü işletim sisteminden gelir; türü bilinmeyen dosya yalnız uzantıyla eşleşebilir.

## Örnek

```tsx
import { dropzone } from "march/behaviors/dropzone";

function ImageDrop(props: { upload: (f: File) => Promise<void> }) {
  let $over = false;
  let $error = "";
  return <div
    tabindex="0"
    class={["drop", { highlighted: $over }]}
    use:dropzone={[dropzone, {
      accept: "image/*,.svg",
      paste: true,                                       // Ctrl+V a screenshot here
      onOver: (on) => { $over = on; },
      onFiles: (files) => { $error = ""; files.forEach((f) => void props.upload(f)); },
      onReject: (files) => { $error = `${files.length} file(s) are not images`; },
    }]}
  >
    Drop images here, or paste them
    <If when={$error}><p role="alert">{$error}</p></If>
  </div>;
}
```

## Sık yapılan hatalar

- Sürükle-bırakı dosya eklemenin tek yolu yapmak: klavye ve dokunmatik kullanıcılar için düğme ya da girdi bırakın.
- Reddedilen dosyalar için `onFiles` beklemek: onlar `onReject`'e gider; `accept: ".png"` ile `.PNG` dosyası yine eşleşir.
- Dosya içeriğini `onOver` içinde okumaya çalışmak: sürükleme sırasında tarayıcı içeriği açmaz; `onFiles`'ı bekleyin.
