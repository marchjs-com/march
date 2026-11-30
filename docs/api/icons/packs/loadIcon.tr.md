`loadIcon(ref)`, bir ikonu adıyla getirir ve onun sözünü (promise) döndürür: `await loadIcon("lucide:user")`. Reaktif olan
ve ikon gelene kadar boş yer tutucu veren `icon()`'un aksine `loadIcon` bekler ve ikonun var olup olmadığını açıkça
söyler: ikon, paket ya da ad bilinmiyorsa `undefined`. Reaktif kapsam olmayan kodda kullan.

## Ne zaman kullanılır

- Bir adın geçerli olduğunu denetlemek (kullanıcının ikon adı yazdığı form alanı, derleme ya da test betiği).
- JSX dışındaki bir şeye verilecek ikon nesnesini almak: canvas, dışa aktarılan dosya, `svgIcon`, üçüncü taraf bileşen.
- İkonları gösterilmeden önce önyüklemek, böylece hiçbir şey yanıp sönmez.
- JSX'te ya da bileşende çizmek için kendiliğinden güncellenen **icon(ref)** ya da `<Icon name="…">` kullan.

## Nasıl çalışır

`ref`, `parseIconRef` ile paket kimliği ve ada ayrılır (önek yoksa March seti). Fonksiyon paketi kayıt defterinde bulur ve
`resolve(name)`'ini çağırır; dönen her şey (ikon, `undefined` ya da söz) bir söze sarılır. O kimlikte paket yoksa hata
vermeden hemen `undefined` ile çözülür. `icon()`'un tuttuğu önbelleği kullanmaz ve sonradan kaydedilecek bir paketi
beklemez; paketi önce kaydet. Paketin kendi yükleyicisi başarısız olursa (ağ hatası) söz reddedilir; paket ağdan
yükleniyorsa yakala.

## Parametreler

- `ref` — `icon()`'daki gibi `"user"` ya da `"paket:ad"`.

## Dönüş değeri

`Promise<IconDef | undefined>`.

## Örnek

```ts
import { registerIconPack, loadIcon } from "march/icons/packs";
import { svgIcon } from "march/icons";
import lucide from "march/icons/lucide/pack";

registerIconPack(lucide);

// validate a name typed by the user, then show a preview
export async function previewIcon(ref: string, host: HTMLElement): Promise<boolean> {
  const def = await loadIcon(ref);
  if (!def) return false;            // unknown pack or name
  host.replaceChildren(svgIcon(def, "m-svg m-svg-xl", ref));
  return true;
}

await previewIcon("lucide:user", document.body);   // true
await previewIcon("lucide:no-such-icon", document.body); // false
```

## Sık yapılan hatalar

- JSX içinde değer beklemek: söz döner. Eşzamanlı ve reaktif olan `icon()`'dur.
- `registerIconPack`'ten önce çağırmak: cevap `undefined` olur.
- Beklememek: `if (loadIcon(ref))` hep doğrudur, çünkü söz doğru sayılır.
