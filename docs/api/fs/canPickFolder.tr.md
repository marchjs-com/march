`canPickFolder()`, bu tarayıcının `pickFolder()` ile kullanıcının diskinden bir klasör açıp açamayacağını söyler;
destek varsa `true` döner. Tıklama başarısız olmasın diye "Klasör aç" düğmesini göstermek ya da gizlemek için
kullanılır.

## Ne zaman kullanılır

- Disk klasörlerini hiç sunup sunmamaya, ya da `idbFs` / `opfsFs` / zip yüklemeye düşmeye karar vermek için.
- Özellik yokken reddedilen `pickFolder` çağrısından önce.

## Nasıl çalışır

Yalnızca `globalThis` üzerinde File System Access API'nin giriş noktası olan `showDirectoryPicker` var mı diye bakar.
Bu, Chromium tabanlı masaüstü tarayıcılarda (Chrome, Edge, Opera) vardır; Firefox ve Safari'de yoktur. Denetim ucuz ve
eşzamanlıdır; izin istemez ve kullanıcının kabul edip etmeyeceğini söylemez: `true` olması da tıklama ve kullanıcı
onayı gerektirir. Güvenli olmayan bağlamda (düz `http`) API bulunmaz, sonuç orada da `false` olur.
`boolean` döner.

## Örnek

```tsx
import { canPickFolder, pickFolder, localFs, idbFs } from "march/fs";
import { Button } from "march/ui";

function OpenProject(props: { onOpen: (fs: ReturnType<typeof localFs>) => void }) {
  return (
    <>
      {/* only browsers that can open folders get the button */}
      {canPickFolder() ? (
        <Button on:click={async () => props.onOpen(localFs(await pickFolder()))}>Open folder</Button>
      ) : (
        <p>This browser cannot open folders. Your project is kept in the browser instead.</p>
      )}
    </>
  );
}
```

## Sık yapılan hatalar

- `true` değerini izin sanmak: seçici yine kullanıcıya sorar ve kullanıcı vazgeçebilir.
- Sunucuda (SSR) çağırmak: orada `globalThis` üzerinde `showDirectoryPicker` yoktur, sonuç `false` olur.
