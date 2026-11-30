`PopoverPanel`, `Popover`'ın tetikleyicisiz ve sarmalayıcı öğesiz yüzen panelidir: paneli elindeki bir `anchor`'a göre
yerleştirir ve sayfada yanına hiçbir şey bırakmaz. `Menu`, `Dropdown` ve `ContextMenu` panellerini onunla açar; paneli
açan öğe zaten varsa ve sarılmaması gerekiyorsa doğru araçtır: öneriler gösteren bir metin alanı, imleçte panel açan
bir düzenleyici, bir noktada panel açan bir tuval.

## Ne zaman kullanılır

- Çapa senin çizdiğin bir öğeyse ve açık durumu sendeyse: **PopoverPanel**.
- Panel açan bir düğme: **Popover** (tetikleyicinin tıklamasını ve ARIA bilgisini senin için bağlar).
- İşaretçinin olduğu yerde komut listesi: **ContextMenu**; bir düğmenin altında: **Menu**.

## Nasıl çalışır

`PopoverPanel`, `trigger` ve `class` dışında `Popover`'ın prop'larını alır ve bir erişimci döndürür: JSX'inde herhangi
bir yere koy; kapalıyken hiçbir şey, açıkken (bir Portal katmanında) paneli üretir. Tetikleyici olmadığı için onu senin
yerine kimse açıp kapatmaz: uygulamada `open` (bir sinyal ya da `bind:open`) ile denetler, `onOpenChange` / `setOpen`
içinden kapatırsın. Panelin ve çapanın dışına basmak ya da Escape, `"outside"` / `"escape"` nedeniyle kapanmayı ister.
Odağın döneceği bir tetikleyici yoktur; bu yüzden `close(true)` ve Escape odağı taşımaz: gerekiyorsa `onOpenChange`
içinde kendin yap.

## Prop'lar

`trigger` ve `class` dışındaki Popover prop'ları. Burada en önemlileri: `anchor` (öğe ya da erişimci; panel ona göre
yerleşir), `open` / `bind:open` / `setOpen`, `onOpenChange(open, why)`, `placement` (varsayılan `"bottom-start"`),
`role` (varsayılan `"dialog"`), `autoFocus` (varsayılan `true`; çapa yazmaya devam eden bir alansa `false` ver),
`flush`, `width`, `title`, `footer`, `panelClass`, `panelProps`, `children`.

## Dönüş değeri

JSX'e konacak bir erişimci (`() => unknown`).

## Örnek

```tsx
import { PopoverPanel, TextInput, OptionList } from "march/ui";

function CitySearch(props: { search: (q: string) => string[]; pick: (city: string) => void }) {
  let $q = "";
  let $open = false;
  let input: HTMLElement | undefined;
  const $hits = props.search($q);
  return <div class="city-search">
    <TextInput ref={(el) => { input = el; }} bind:value={$q} onChange={(v) => { $open = v.length > 1; }} />
    {/* the panel hangs on the input; typing continues because autoFocus is off */}
    <PopoverPanel anchor={() => input} bind:open={$open} role="listbox" flush autoFocus={false} motion="none">
      <OptionList keysFrom={() => input} options={$hits.map((c) => ({ value: c, label: c }))} onPick={(c) => { props.pick(c); $open = false; }} />
    </PopoverPanel>
  </div>;
}
```

## Sık yapılan hatalar

- `anchor` vermemek: geri düşülecek bir tetikleyici ya da sarmalayıcı yoktur, panelin yerleşeceği bir şey kalmaz.
- `open` vermeyip kendi durumuna güvenmek: tetikleyici olmadan onu hiçbir şey yeniden açamaz (`defaultOpen` yalnızca
  bir kez açar). `open` / `bind:open` ile denetle.
