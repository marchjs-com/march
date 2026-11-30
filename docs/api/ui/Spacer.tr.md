`Spacer`, bir flex satırındaki bütün boş alanı kaplayan boş bir elementtir; böylece ondan sonra gelen her şey satırın
öbür ucuna itilir. Bir üst çubukta logoyu ya da başlığı bir yana, kullanıcı menüsünü ya da eylemleri öbür yana koymanın
olağan yoludur; `justify-content` ya da kenar boşluğu yazmana gerek kalmaz. Flex yerleşimi yazı yönünü izlediği için
"öbür uç" soldan sağa sayfada sağ, sağdan sola sayfada soldur; hiçbir şeyi aynalaman gerekmez.

## Ne zaman kullanılır

- Bir baş grubu ve bir son grubu olan çubuk (marka … kullanıcı menüsü, başlık … düğmeler): ikisinin arasına bir
  `Spacer` koy.
- Üç grup (baş, orta, son): orta grubun iki yanına birer Spacer.
- Bir `PanelHeader`: orada gerek yok; `actions` zaten sona itilir.
- Öğeler arasında sabit boyutlu boşluk: Spacer değil, kapsayıcının `gap` değeri (`<Stack gap={2}>`).

## Nasıl çalışır

`Spacer()` prop almaz ve `flex: 1 1 auto` olan bir `<span class="m-spacer" aria-hidden="true">` döndürür. Yalnızca bir
flex kapsayıcısının (`Stack`, `Toolbar`, `display: flex` olan bir element) içinde işe yarar. Satırda yatay büyür;
sütunda dikey büyür ve ardından gelen öğeleri alta iter; son öğesi (ayarlar, çıkış) en altta durması gereken bir kenar
çubuğu için kullanışlıdır. Aynı kapsayıcıdaki birden çok Spacer boş alanı eşit paylaşır. Boş alan yoksa genişliği
sıfırdır ve hiçbir şeyi değiştirmez.

## Örnek

```tsx
import { Stack, Spacer, Brand, UserMenu, Button } from "march/ui";

function TopBar(props: { user: { name: string }; signOut: () => void }) {
  return <Stack direction="row" align="center" gap={2}>
    <Brand name="Acme" />
    {/* everything after the Spacer goes to the end of the row (mirrored in RTL) */}
    <Spacer />
    <Button variant="ghost" href="/help">Help</Button>
    <UserMenu name={props.user.name} items={[{ label: "Sign out", onSelect: props.signOut }]} />
  </Stack>;
}
```

## Erişilebilirlik

Element süs amaçlıdır: `aria-hidden="true"`, içeriği yok, odaklanamaz. Okuma ve Tab sırası öğelerin DOM'daki
sırasıdır; Spacer bunu etkilemez.

## Sık yapılan hatalar

- Flex olmayan bir kapsayıcıya (düz bir `<div>`) koymak: hiçbir etkisi olmaz.
- Sabit bir boşluk için kullanmak: sabit bir miktar değil, bütün boş alanı kaplar.
- `size` ya da `class` gibi prop'lar vermek: hiçbirini almaz. Farklı bir davranış için kapsayıcının `justify` değerini
  ayarla ya da bir öğeye `margin-inline-start: auto` ver.
