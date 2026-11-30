`FileUpload` kişinin dosya eklemesini sağlar: dosyaları bir alana bırakır, alana tıklayıp dosya seçiciyi açar ya da
yapıştırır. Bir dosya tutulmadan önce `accept` (türler) ve `maxSize` (bayt), `multiple` ile de `maxFiles` kurallarına
göre denetlenir; reddedilen dosyalar nedeniyle birlikte listelenir. Tutulan dosyalar küçük görsel (resimler) ya da küçük
oynatıcı (ses), boyut ve kaldırma düğmesi olan satırlar olarak görünür. Bir `upload` işlevi verirsen her dosya hemen
gönderilir; ilerleme çubuğu, iptal düğmesi ve "Uploaded" rozeti çıkar; değer de işlevinin döndürdüğü şey olur (bir
URL, bir id).

## Ne zaman kullanılır

- Bir forma belge ya da resim eklemek, hemen yükleyerek ya da yüklemeden: **FileUpload**.
- Kendi tasarladığın daha büyük bir alana (bir pano, bir düzenleyici) dosya bırakmak: FileUpload'un üzerine kurulduğu
  `dropzone` davranışı.
- Kırparak tek bir profil resmi seçmek: resme özel bir bileşen; FileUpload dosyayı gösterir, düzenlemez.

## Nasıl çalışır

Bileşen bir kez çalışır. Kökü, gizli bir `<input type="file">`, bırakma alanı (`role="button"`), bir hata listesi ve
dosya satırlarından (ListRow) oluşan bir `ul` içeren `div.m-upload`'dır.

- **`upload` yokken** değer `File`'dır (`multiple` ile `File[]`). Hiçbir şey tarayıcıdan çıkmaz; dosyaları form
  gönderilirken kendin yollarsın.
- **`upload(file, { onProgress, signal })` ile** kabul edilen her dosyanın yüklemesi hemen başlar. Çubuğu ilerletmek
  için `onProgress(0.4)` ya da `onProgress({ loaded, total })` çağır; İptal ve kaldırma isteği gerçekten durdursun diye
  `signal`'ı (`AbortSignal`) `fetch`'e ver. Söz (promise) çözülünce satır "Uploaded" gösterir ve çözülen değer bileşenin
  değerine katılır; reddedilirse satır hata metnini gösterir. Değerde yalnızca biten yüklemeler bulunur.
- Tekli kip bir dosya tutar: yeni kabul edilen dosya eskisinin yerine geçer (eskinin yüklemesi iptal edilir);
  reddedilen dosya mevcut olanı yerinde bırakır.
- Resim ve ses önizlemeleri nesne URL'leri kullanır; bunlar dosya kaldırılınca ve bileşen temizlenince serbest
  bırakılır. Temizlikte süren yüklemeler de iptal edilir.
- File olmayan bir başlangıç değeri (URL metni, `{ name }` ya da `{ url }` nesneleri), yeni dosya seçilene kadar
  kaldırma düğmeli mevcut dosyalar olarak listelenir.

## Prop'lar

- `value` / `bind:value` — `upload` yokken `File | File[]`, varken yükleme sonuçları; varsayılan `null` (`multiple`
  ile `[]`).
- `accept` — yerel öznitelikteki gibi izin verilen türler: `"image/*,.pdf"`.
- `multiple` — birden çok dosya; değer dizi olur.
- `maxSize` — dosya başına en büyük boyut, bayt (`5_000_000`).
- `maxFiles` — tutulan en fazla dosya (yalnız `multiple` ile).
- `upload` — `(file, { onProgress, signal }) => Promise<result> | result`.
- `label` — bırakma alanının metni (varsayılan "Drop a file here or click to choose", `multiple` ile çoğul).
- `hint` — altındaki küçük satır; varsayılan olarak ikisinden biri verilmişse `accept · max 5 MB`; `false` kaldırır,
  bir metin ya da düğüm onun yerine geçer.
- `preview` — `false` yalnız adları gösterir (küçük görsel ya da oynatıcı yok).
- `removeIcon` — satırın kaldırma düğmesinde "×" yerine içerik.
- `labels` — diğer tüm metinler: `max(size)`, `uploaded`, `cancel`, `uploading(name)`, `cancelUpload(name)`,
  `remove(name)`, `typeNotAllowed(name)`, `tooLarge(name, max)`, `tooMany(max)`.
- `onError` — reddedilen dosya ya da başarısız yükleme için `(message, file) => void`.
- `disabled` / `readonly` — seçme ve bırakma yok; `readonly` kaldırma düğmelerini de gizler. Ortak prop'lar: `id`,
  `name`, `aria-label`, `class` (köke).

## Olaylar

Tutulan dosyalar ya da biten yüklemeler değiştikçe `onChange(value)`; bir dosya `accept`, `maxSize` ya da `maxFiles`
nedeniyle reddedilince ya da yüklemesi başarısız olunca `onError(message, file)` (satır da hatayı gösterir).

## Örnek

```tsx
import { FileUpload, Field } from "march/ui";

// send one file with progress; `signal` lets Cancel abort the request
function sendFile(file: File, ctx: { onProgress: (p: number) => void; signal: AbortSignal }) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files");
    xhr.upload.onprogress = (e) => ctx.onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve(JSON.parse(xhr.responseText).url) : reject(new Error(xhr.statusText)));
    xhr.onerror = () => reject(new Error("Network error"));
    ctx.signal.addEventListener("abort", () => xhr.abort());
    xhr.send(file);
  });
}

function Attachments() {
  let $urls: string[] = [];
  return <Field label="Attachments" group>
    <FileUpload bind:value={$urls} multiple maxFiles={5} accept="image/*,.pdf" maxSize={10_000_000}
      upload={sendFile} onError={(msg) => console.warn(msg)} />
  </Field>;
}
```

## Erişilebilirlik ve klavye

Bırakma alanı odaklanabilen bir `role="button"`'dur: Enter ya da Boşluk dosya seçiciyi açar, yapıştırılan dosya
bırakılmış gibi alınır. Reddedilen dosyalar `role="alert"` bir listede yazılır. Her ilerleme çubuğu "Uploading
report.pdf" diye adlandırılır, her düğme ne yaptığını söyler ("Cancel upload of report.pdf", "Remove report.pdf"),
yükleme hatası satırında bir uyarıdır.

## Sık yapılan hatalar

- `upload` olmadan değerde URL beklemek: değer `File`'dır; ya kendin yükle ya da `upload` ver.
- `signal`'ı `fetch`'e vermemek: İptal satırı kaldırır ama istek sürmeye devam eder.
- `accept`'e güvenlik olarak güvenmek: yalnız tarayıcıda süzer; türü ve boyutu sunucuda yeniden denetle.
- Her `onError`'ı reddedilmiş dosya sanmak: başarısız bir yükleme de onu hatanın mesajı ve dosyayla çağırır; dosya o
  sırada başarısız olarak işaretli bir satırdadır.
- `multiple` olmadan `maxFiles` vermek: tekli kip her zaman bir dosya tutar ve onu yok sayar.
