`folderPermission(handle, mode?, request?)`, önceki bir ziyaretten sakladığınız klasör tutamacını kullanma iznini
denetler ve istenirse ister. Tarayıcı verilmiş izni oturumlar arasında unutur; bu yüzden hatırlanan klasör,
`localFs` onu yeniden kullanmadan önce denetlenmelidir.

## Ne zaman kullanılır

- `recallFolder` ile gelen klasörü yeniden açarken: "Kaldığın yerden devam et" tıklamasıyla izin isteyin.
- Doğru arayüzü göstermek için: `"granted"` doğrudan aç, `"prompt"` düğme göster, `"denied"` kullanıcıdan yeniden
  seçmesini iste.
- `pickFolder` hemen sonrasında gerekmez: seçilen klasöre zaten izin verilmiştir.

## Nasıl çalışır

Tutamacın `queryPermission({ mode })` yöntemini çağırır. Tarayıcıda böyle bir yöntem yoksa (eski olanlar)
`"granted"` varsayar. Cevap `"prompt"` ve `request` `true` ise tarayıcının izin penceresini gösteren
`requestPermission({ mode })` çağrılır ve onun cevabı döner (soramıyorsa `"denied"`). Diğer tüm durumlarda sormadan
sorgu sonucunu döndürür. İstek bir **kullanıcı hareketi** gerektirir; bu yüzden `request: true` değerini yalnızca bir
tıklama işleyicisinde ve klasöre neden ihtiyaç duyduğunuzu kendi açıklamanızla (bir "ön istem") anlattıktan sonra
kullanın: durup dururken çıkan pencere reddedilir.

## Parametreler

- `handle` — genelde `recallFolder`'dan gelen bir `DirHandle`.
- `mode` — `"readwrite"` (varsayılan) ya da `"read"`.
- `request` — durum `"prompt"` iken tarayıcı penceresini göstermek için `true`. Varsayılan `false`: yalnızca bakar.

`Promise<PermissionState>` döner: `"granted"`, `"prompt"` ya da `"denied"`.

## Örnek

```ts
import { recallFolder, folderPermission, localFs, pickFolder } from "march/fs";

// on load: only look, never prompt
const saved = await recallFolder("last-project");
const state = saved ? await folderPermission(saved) : "denied";
// "granted": open at once; "prompt": show a "Reopen project" button; otherwise: show "Open folder"

// in the click handler of the "Reopen project" button: now it may ask
async function reopen() {
  const handle = saved!;
  if ((await folderPermission(handle, "readwrite", true)) === "granted") return localFs(handle);
  return localFs(await pickFolder()); // the user declined: choose again
}
```

## Sık yapılan hatalar

- Sayfa yüklenirken `request: true` kullanmak: hareket olmadan tarayıcı reddeder ya da kullanıcı geri çevirir.
- `"prompt"` değerini başarısızlık saymak: yalnızca "önce sor" demektir.
- Kullanacağınızdan farklı bir `mode` vermek: `"read"` izni yazmaya izin vermez.
