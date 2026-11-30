`march/icons/packs`'teki `Icon`, `march/icons`'un `<Icon>`'una fazladan bir prop, `name`, ekler. İçe aktarılmış ikon
nesnesi yerine ikonun adını yazarsın, `<Icon name="lucide:user" />`; ad kayıtlı ikon paketlerinde aranır. Geri kalan
her şey (boyutlar, label, class, yerinde yeniden boyama) düz `Icon` ile aynıdır.

## Ne zaman kullanılır

- İkon çalışma zamanında adla seçiliyor ya da bir ikon paketinden geliyor: `march/icons/packs`'ten **Icon**.
- March setinden sabit bir ikon: `march/icons`'tan düz `Icon` ve `of={users}` (daha küçük; paket kodu yok).
- Bir bileşenin `icon` prop'una (Button, Card…) hiç değişmeyen bir ad: oraya `icon="lucide:heart"` yaz; derleyici o tek
  ikonu senin için içe aktarır.

## Nasıl çalışır

Bileşen, temel `Icon`'a bir getter verir: `of`, verdiğin `of`'tur; vermediysen `icon(name)`. `icon()` reaktiftir; bu
yüzden tembel yüklenen paket ikonu getirirken ilk çizim boş bir `<svg>` olabilir ve ikon gelince aynı `<svg>` yeniden
boyanır; paketi ikon ekrandayken kaydedersen ya da `name`'i bir sinyalden değiştirirsen de aynısı olur. `size`, `label`
ve `class` canlı değer olarak geçer. Paketin kendi görünümü (ızgarası, çizgi kalınlığı, dolu ya da konturlu kipi, sağdan
sola yansıtma) ikonun paint kancasıyla uygulanır; böylece Phosphor ve Lucide ikonları yazarlarının tasarladığı gibi
görünür. Bilinmeyen adlar ve kayıtlı olmayan paketler hata vermeden hiçbir şey çizmez.

## Prop'lar

- `name` — `"user"` (March seti) ya da `"paket:ad"` (`"lucide:user"`, `"tabler:chart-bar"`). Paket `registerIconPack` ile
  kayıtlı olmalı.
- `of` — ikon nesnesi. İkisi de verilirse `name`'e üstün gelir.
- `size` — `"xs"` | `"sm"` | `"md"` (varsayılan) | `"lg"` | `"xl"` | `"em"`; düz Icon'daki gibi.
- `label` — erişilebilir ad; verilmezse ikon süstür (`aria-hidden`).
- `class` — `<svg>`'ye eklenen ek sınıflar.

## Örnek

```tsx
import { Icon, registerIconPack } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";
import tabler from "march/icons/tabler/pack";

registerIconPack(lucide);
registerIconPack(tabler);

function PackPreview() {
  let $pack = "lucide";
  return (
    <div>
      <button on:click={() => ($pack = $pack === "lucide" ? "tabler" : "lucide")}>Paketi değiştir</button>
      {/* the name follows the signal: the same <svg> is repainted with the other pack's icon */}
      <Icon name={`${$pack}:chart-bar`} size="xl" label="Grafik" />
      <Icon name="search" />   {/* no prefix: the March set */}
    </div>
  );
}
```

## Sık yapılan hatalar

- `registerIconPack(...)`'i unutmak: hiçbir şey çizilmez ve uyarı gelmez.
- Paket ikonu için camelCase dışa aktarma adını kullanmak (`"lucide:chartBar"`); paket adları setteki gibi yazılır
  (`"chart-bar"`). İki biçimi yalnızca March seti kabul eder.
- Küçük paket beklemek: çalışma zamanında çözülen her ad, paketinin arama kodunu da taşır. Sabit ikonları içe aktar.
