`Icon`, tek bir ikonu satır içi `<svg>` olarak çizer. Bir ikon nesnesi alır (`of={users}`), onu geçerli yazı renginde
küçük bir ölçekten seçilen boyutta boyar ve `label` vermedikçe süs amaçlıdır (ekran okuyuculardan gizli). `Button`,
`NavMenu`, `Empty`, `Card` gibi bileşenler `icon={...}` verdiğinde içeride bunu kullanır; sen ise ikon yerleşiminde tek
başına durduğunda doğrudan kullanırsın.

## Ne zaman kullanılır

- Kendi işaretlemenin ortasında bir ikon (başlığın yanı, durum satırı): **Icon**.
- `icon` prop'u olan bir March bileşeninin içinde (Button, Card, Stat…): ikonu o prop'a ver; `<Icon>` yazma.
- Yalnızca ikonlu düğme: odağı ve zorunlu erişilebilir etiketi de halleden **IconButton**.
- Çalışma zamanında adla seçilen ikon (`"lucide:user"`): `march/icons/packs`'ten `<Icon name="…">`.

## Nasıl çalışır

`Icon` bir kez çalışır ve `<svg>` döndürür. İçindeki bir etki `of`, `size`, `label` ve `class`'ı okur ve aynı `<svg>`
elementini yerinde yeniden boyar; bu yüzden bu prop'lar sinyal olabilir (`size={$size}`) ve element yeniden
oluşturulmaz. `paintIcon` kullanılır: viewBox `0 0 24 24`, `data-icon` ikonun adı, `focusable="false"`, şekiller
`createElementNS` ile yeniden kurulur. Elementin sınıfları `m-svg` ve `m-svg-<boyut>`'tur; çizgi `currentColor`
olduğundan ikon çevresindeki yazının rengini alır (üst elemente `color` ver), çizgi kalınlığı temanın
`--m-icon-stroke` değerini izler.

- `label` yoksa: `aria-hidden="true"`, rol yok (süs).
- `label` varsa: `role="img"` ve `aria-label`; okunur.

## Prop'lar

- `of` — çizilecek ikon nesnesi (zorunlu): `march/icons`'tan bir içe aktarma (`users`) ya da kendi `defineIcon(...)`'un.
- `size` — `"xs"` 12px, `"sm"` 14px, `"md"` 16px (varsayılan), `"lg"` 20px, `"xl"` 24px ya da çevredeki yazı boyutunu
  izleyen `"em"`. Canlı değer verilebilir.
- `label` — erişilebilir ad. İkon, aynı şeyi söyleyen bir yazıyı süslüyorsa boş bırak.
- `class` — `<svg>`'ye eklenen ek sınıflar.

## Örnek

```tsx
import { Icon, users, alertTriangle, check } from "march/icons";

function TeamStatus(props: { members: number; healthy: boolean }) {
  let $big = false;
  return (
    <p style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
      {/* decorative: the text beside it says it all */}
      <Icon of={users} />
      <span>{props.members} üye</span>

      {/* meaningful on its own: give it a name, and tint it through the parent colour */}
      <span style={{ color: props.healthy ? "var(--m-success)" : "var(--m-danger)" }}>
        <Icon of={props.healthy ? check : alertTriangle} label={props.healthy ? "Sağlıklı" : "İlgi gerekiyor"} size={$big ? "xl" : "lg"} />
      </span>

      <button on:click={() => ($big = !$big)}>Boyutu değiştir</button>
    </p>
  );
}
```

## Sık yapılan hatalar

- `<Icon of="users" />` yazmak: `of` ad değil ikon nesnesi alır. Adlar için `march/icons/packs`'ten
  `<Icon name="users" />` kullan.
- `label`'sız (ya da düğmesi etiketsiz) yalnız ikonlu kontrol: ekran okuyucu hiçbir şey söylemez.
- CSS'te `<svg>`'ye `fill` ya da `stroke` rengi verip şekil başına renk beklemek; bunun yerine `color` ver.
- Aynı sözcüklerin yanındaki ikona `label` vermek: iki kez okunur.
