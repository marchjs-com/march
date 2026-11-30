`<Extensions use={[…]}>`, eklentileri **yalnız kendi içinde çizilen bileşenler için** etkinleştirir. Sayfanın geri kalanına
dokunulmaz. `extend`'in kapsamlı halidir: bir bileşeni tüm uygulamada değiştirmek yerine tek bir alanda (ayarlar paneli,
önizleme, bir müşterinin markalı bölümü) değiştirirsin.

## Ne zaman kullanılır

- Tek bir bölgeye uygulanacak tema ya da davranış: sıkışık tablodaki küçük düğmeler, yalnız tanıtım sayfalarında izleme,
  yalnız gömülü bir önizlemede test kimlikleri.
- Duruma bağlı eklentiler: `use` bir fonksiyon olabilir; kapsamda bir bileşen oluşturulduğunda okunur.
- Uygulama genelinde davranış için başlangıçta `extend` / `intercept` kullan.
- Kapsamın içinde bile bir eklentiyi yok saymasını istediğin tek örnek: `m:extend={false}` (ya da adıyla birkaçına izin
  vermek için `m:extend={["yalniz-bu-ad"]}`).

## Nasıl çalışır

`Extensions`, `withExtensions(use, render)`'ın bileşen biçimidir. Listeyi sahiplik ağacı (context) üzerinden sağlar;
altında şimdi ya da sonra (`<If>` ya da `<For>` içinde, bir tıklamadan sonra) oluşturulan her bileşen kapsamı bulur ve
global eklentilerin üzerine bu eklentilerle boru hattından geçer. Global olarak hiçbir şey kaydedilmez ve geride bir şey
kalmaz: kapsam sahibiyle birlikte biter. Kapsamlar iç içe geçebilir: içteki `<Extensions>` dıştakine eklenir.

`use`'un her öğesi şunlardan biridir:

- bir eklenti (`defineExtension`'dan ya da düz bir tanım): kendi `target`'ına uygulanır (varsayılan `"*"`, her bileşen;
  yalnız prop ve `setup` ekler); ya da
- hedefi burada seçmek için `[target, extension]` çifti: `[Button, smallButtons]`.

`use` bir liste ya da liste (veya `null`) döndüren fonksiyon olabilir. Fonksiyon kapsamda her bileşen oluşturulduğunda okunur;
sonradan oluşturulanlar o anki listeyi kullanır, ekranda olan bileşenler yeniden çizilmez. Hedef kuralları `extend` ile aynıdır: `"*"` eklentileri yalnız prop ve `setup` ekler; `on` ve `render`
adlı bileşen ister.

`children` kapsamın içinde çizilir. En üst düzeyde canlı bir bölge ise bileşen onu önce bir parçaya (fragment) çizer;
böylece sonradan çizdikleri de kapsamın içinde kalır.

## Prop'lar

- `use` — burada etkin eklentiler (yukarıya bak). Zorunlu.
- `children` — eklentilerin uygulandığı içerik.

## Örnek

```tsx
import { Extensions, defineExtension } from "march";
import { Button, Card } from "march/ui";

const compact = defineExtension({
  name: "compact",
  target: Button,
  props: (p) => ({ size: p.size ?? "sm", variant: p.variant ?? "ghost" }),
});

function Settings() {
  return <div>
    {/* inside: Buttons default to small and ghost */}
    <Extensions use={[compact]}>
      <Card><Button>Save</Button><Button>Reset</Button></Card>
    </Extensions>
    {/* outside: untouched */}
    <Button>Help</Button>
  </div>;
}
```

## Sık yapılan hatalar

- Eklentiyi dışarıda tutup başka yerde oluşturulan bileşenlerin değişmesini beklemek: yalnız kapsamın içinde oluşturulanlar
  etkilenir.
- `use` değişince ekranda olan bileşenlerin yeniden biçimlenmesini beklemek: onlar oluşturuldukları haliyle kalır.
- `use` içinde `"*"` ile `on` ya da `render` kullanmak: hata fırlatır; adlı bir bileşen hedefi ver.
