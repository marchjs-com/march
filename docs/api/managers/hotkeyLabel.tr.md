`hotkeyLabel(combo)` kod için yazılmış bir kısayolu kişiye göstereceğiniz metne çevirir: `"mod+k"` Windows ve Linux'ta
`Ctrl+K`, Mac'te `⌘K` olur; `"g h"` gibi bir dizi `G H` olur. Arayüzde kısayol gösterdiğiniz her yerde kullanın; etiket
platforma hep uyar.

## Ne zaman kullanılır

- İpucu balonlarında, menü öğelerinde ve düğmelerde: `Kaydet (Ctrl+S)`.
- Kendi yardım ekranınızda. Yalnızca hazır etiketli tüm bağlamaların listesi gerekiyorsa `hotkeys.list()` her biri için
  zaten `label` döndürür.
- Dizisiz tek bir tuş birleşimi için `march/ui`'daki `formatKey` aynı işi yapar; `hotkeyLabel` ayrıca adımlar arasındaki
  boşluğu da anlar.

## Parametreler

- `combo` — `hotkeys.bind`'a verdiğiniz aynı metin: `+` ile birleşen tuşlar (`"mod+shift+s"`, `"alt+enter"`, `"?"`) ve bir
  dizinin boşlukla ayrılmış adımları (`"g h"`). `mod`, platformun ana değiştiricisidir (Apple cihazlarda ⌘, diğerlerinde
  Ctrl).

## Dönüş değeri

Her adım için bir etiket içeren, boşlukla birleştirilmiş görüntü metni.

## Örnek

```tsx
import { hotkeys, hotkeyLabel } from "march/managers";
import { Button } from "march/ui";

hotkeys.bind("mod+s", save, { description: "Save", group: "File" });
hotkeys.bind("g h", goHome, { description: "Go home" });

export function SaveButton() {
  return (
    <Button on:click={save} title={`Save (${hotkeyLabel("mod+s")})`}>
      Save
    </Button>
  );
}

hotkeyLabel("g h"); // "G H"
```

## Sık yapılan hatalar

- Kullanıcıya ham metni (`mod+s`) göstermek; o bir koddur, etiket değil.
- Etiketi sunucuda bir kez hesaplamak: kullanıcının platformuna bağlıdır, tarayıcıda çağırın.
