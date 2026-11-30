`formatKey`, March'ın yazdığı biçimdeki bir kısayolu (`"mod+shift+k"`) kullanıcının kendi klavyesinde görmeyi beklediği
metne çevirir: Windows ve Linux'ta `Ctrl+Shift+K`, Mac'te `⇧⌘K`. Arayüzde bir kısayol gösterecek her yerde kullan: ipucu
(tooltip), menü satırı, yardım penceresi.

## Ne zaman kullanılır

- Bir etiketin yanında ya da ipucunda kısayol göstermek: `formatKey("mod+s")`.
- Etiket ve kısayolu tek metinde istemek: ``${label} (${formatKey("mod+s")})`` "Save (Ctrl+S)" verir.
- Tanımlı tüm kısayolların yardım penceresinde listesi: `shortcuts()` her birini `formatKey` ile üretilmiş `label` ile
  zaten döndürür; orada genelde kendin çağırmazsın.
- Kısayolu çalıştırmak: bu `key()` işidir; `formatKey` yalnızca metin üretir, hiçbir şey kaydetmez.

## Nasıl çalışır

Kombinasyonu `parseKey` ile çözer ve geçerli platforma (`isMac()`) göre etiketi kurar:

- **Windows / Linux**: değiştirici tuşlar `Ctrl`, `Alt`, `Shift`, `Win` (`meta` tuşu) sırasıyla, ardından tuş, `+` ile
  birleşik: `Ctrl+Alt+Shift+K`.
- **macOS**: aralarında ayraç olmayan semboller; sıra `⌃` (ctrl), `⌥` (alt), `⇧` (shift), `⌘` (meta), sonra tuş: `⇧⌘K`.
  Backspace orada `⌫` olarak çizilir.
- Ana tuş büyük harfe çevrilir (`k` olur `K`); bazı tuşlar ad ya da ok alır: `Space`, `Esc`, `Enter`, `Del`, `↑ ↓ ← →`
  ve `Backspace`.
- `mod` önce platforma göre çözülür: Mac'te `⌘`, diğerlerinde `Ctrl`.

Sonuç düz bir metindir; çağırdığın anda hesaplanır, sonradan değişmez.

## Parametreler

- `combo` — `"mod+k"`, `"ctrl+shift+p"`, `"alt+arrowup"`, `"?"` gibi bir metin. Değiştirici adlarında büyük/küçük harf
  fark etmez (`mod`, `ctrl` / `control`, `cmd` / `meta`, `alt` / `option`, `shift`). Son parça tuştur.

## Dönüş değeri

Geçerli platformun etiketi olan bir `string`.

## Örnek

```tsx
import { formatKey, key, Button } from "march/ui";

function SaveBar(props: { save: () => void }) {
  // the shortcut works everywhere on the page and is removed with this component
  key("mod+s", props.save, { description: "Save the document" });
  return <Button variant="primary" on:click={props.save} title={`Save (${formatKey("mod+s")})`}>
    Save <kbd>{formatKey("mod+s")}</kbd>
  </Button>;
}
```

## Sık yapılan hatalar

- Etikete `"Ctrl+S"` yazıp bırakmak: Mac kullanıcısı yanlış tuşu görür. Etiketi her zaman `formatKey` ile üret.
- Kısayolun geçerli ya da kayıtlı olduğunu denetlemesini beklemek: yalnızca metin biçimler; bilinmeyen bir ad büyük
  harfle gösterilir.
- Sunucuda çağırıp sonucu tarayıcıya göndermek: etiket, kodu çalıştıran makinenin platformuna bağlıdır. Tarayıcıda çağır.
