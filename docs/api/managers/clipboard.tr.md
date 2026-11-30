`clipboard()` uygulamanın pano yardımcısını döndürür: metni, zengin HTML'i ya da bir görseli sistem panosuna kopyalamak,
geri okumak, bir kopyalamanın az önce olduğunu bilmek (düğmeyi "Kopyalandı!"ya çevirmek için), kısa bir geçmiş tutmak
ve bir öğeye yapıştırmayı karşılamak için. Tarayıcının zahmetli yanlarını gizler: varsa modern asenkron Clipboard API'yi,
yoksa düz metin için gizli textarea yedeğini kullanır ve hataları istisna yerine `false` sonuçla bildirir.

## Ne zaman kullanılır

- "Bağlantıyı / kodu / token'ı kopyala" düğmesi: `copy` ve geri bildirim için `copied()` sinyali.
- Biçimli içeriği, e-postaya ya da belgeye yapıştırınca biçim korunsun diye kopyalamak: `copy({ text, html })`.
- Kullanıcının bir düzenleyiciye ya da bırakma alanına görsel veya dosya yapıştırmasına izin vermek: `onPaste`.
- Mantığı olmayan basit bir kopyala düğmesi, aşağıdaki `copy:text` yönergesini kullanabilir.

## Nasıl çalışır

`clipboard()` ilk çağrıda ortak örneği oluşturur. Üyeler:

- `copy(content)`: `Promise<boolean>` döndürür: başarıda `true`, tarayıcı reddederse (izin yok, kullanıcı hareketi yok,
  desteklenmiyor) `false`; fırlatmaz. `content` bir metin (düz metin; asenkron API yoksa gizli textarea ve eski kopyalama
  komutuna düşer), `{ text, html? }` (iki biçim de panoya konur; `html` yoksa ya da asenkron destek yoksa yalnız `text`
  kopyalanır) ya da görsel gibi bir `Blob` (`ClipboardItem` desteği gerekir) olabilir. Bir tıklama ya da tuş
  işleyicisinden çağırın: tarayıcılar kullanıcı hareketi ister.
- `copied()`: **reaktif**, başarılı kopyalamadan sonra `resetMs` süresince (varsayılan 1500 ms) `true`.
- `last()` ve `history()`: son kopyalar, yeniden eskiye, `{ text, kind: "text" | "html" | "blob", at }`; `historySize`
  (varsayılan 10, `0` = yok) sınırlar. Aynı metni yeniden kopyalamak onu başa taşır. Blob için metin `[type]`'dır.
  `clearHistory()` boşaltır. Geçmiş bellektedir ve yalnız **bu uygulamanın** kopyaladıklarını tutar.
- `read()`: pano metniyle `Promise<string>`; tarayıcı kullanıcıdan izin isteyebilir, okuma desteklenmiyorsa ya da izin
  yoksa reddedilir.
- `onPaste(el, fn)`: `el` üzerinde `paste`'i dinler, `fn({ text, html, files, event })` çağırır ve varsayılan olarak
  `preventDefault()` yapar; tarayıcının normal yapıştırmasını korumak için `fn`'den `false` döndürün. `off` döndürür.
- `supported()`: `navigator.clipboard.writeText` var mı.

Yönetici kanalındaki olaylar: `clipboard:copy`, `clipboard:read`, `clipboard:paste`, `clipboard:error`.

**Yönerge.** `<button copy:text={() => link}>Kopyala</button>` tıklamada değeri kopyalar (tıklama anında okunur; işlev
güncel kalır). `copy:html={() => ({ text, html })}` iki biçimi birden kopyalar.

## Örnek

```tsx
import { clipboard } from "march/managers";

export function CopyToken(props: { token: string }) {
  const c = clipboard();
  return (
    <div>
      <code>{props.token}</code>
      <button on:click={() => c.copy(props.token)}>{() => (c.copied() ? "Kopyalandı!" : "Kopyala")}</button>
    </div>
  );
}

export function ImageDrop() {
  let $src = "";
  // JSX gives a real element, so it can be handed to onPaste
  const box = <div tabindex="0">{() => ($src ? <img src={$src} alt="Yapıştırılan" /> : "Buraya görsel yapıştırın")}</div> as HTMLElement;
  clipboard().onPaste(box, (p) => {
    const img = p.files.find((f) => f.type.startsWith("image/"));
    if (!img) return false;                 // not an image: let the browser paste normally
    $src = URL.createObjectURL(img);
  });
  return box;
}
```

## Sık yapılan hatalar

- `copy`'yi zamanlayıcıdan ya da `load` işleyicisinden çağırmak: kullanıcı hareketi yok, `false` döner. Sonucu her zaman
  denetleyin, mesaj gösterin ya da `announce` edin.
- `copied()` geneldir: iki kopyala düğmesi onu paylaşır, ikisi de döner. Düğme başına geri bildirim için kendi sinyalinizi
  tutun.
- `history()`'nin kullanıcının başka yerde kopyaladıklarını göstermesini beklemek; yalnız March ile yapılan kopyalar
  kaydedilir.
- `read()`'in izin sorabileceğini ya da reddedebileceğini unutmak; `try` içine alın.
