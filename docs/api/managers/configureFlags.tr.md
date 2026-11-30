`configureFlags`, özellik bayraklarınızı tanımlar: yeni sürüm çıkarmadan özellikleri açıp kapatan adlandırılmış
anahtarlar. Bayrak yöneticisi (`flags()`), "`newCheckout` bu kişi için açık mı?" sorusunu burada yazdığınız kurallardan
yanıtlar: sabit değer, kullanıcıların bir yüzdesi, bir koşul ya da A/B varyantları. Uygulama başlarken bayrak tablosunun
tamamıyla bir kez çağırın.

## Ne zaman kullanılır

- Bir özelliği kademeli açmak (`{ percent: 25 }`), bitmemiş işi üretimde gizlemek, A/B testi yapmak ya da destek
  ekibinin tek bir cihazda bir şeyi açmasını sağlamak için.
- Uygulama çalışırken bayrakları değiştirmek için yeniden yapılandırmayın: sunucudan gelen değerler için
  `flags().load(values)`, yerel deneme anahtarı için `flags().override(name, value)` kullanın.

## Nasıl çalışır

`configureFlags(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır; sonraki `flags()` çağrısı yenisini
kurar. Bir bayrağın değeri şu sırayla gelir: yerel override, `load()` ile gelen uzak değer, sonra kuralı. Kurallar:

- `true` / `false` — sabit.
- `{ percent: 25 }` — her 100 kullanıcının 25'i için açık. Kullanıcı kimliği ve bayrak adı 0–99 arası bir sayıya
  karıştırılır; aynı kişi hep aynı dilime düşer. `salt`, bayrağı yeniden adlandırmadan dilimi değiştirir.
- `{ when: () => … }` — fonksiyon true döndürdüğü sürece açık; sinyal okuyabilir, yani bayrak reaktiftir.
- `{ variants: { control: 50, annual: 50 } }` — ağırlıklar toplamı 100 olur; kişi bir varyant adı alır.

Tanımsız bayrak `false` olur. Şablonda `<section feature:newCheckout>` öğeyi yalnız bayrak açıkken gösterir.

## Parametreler

- `config.flags` — `Record<string, FlagRule>`, yukarıdaki tablo. Varsayılan `{}`.
- `config.user` — `() => string`, kademeli açılış için kalıcı kimlik. Varsayılan: yerel depoda saklanan rastgele kimlik.
- `config.overrideKey` — override'lar için depo anahtarı; saklanmasın diyorsanız `null`. Varsayılan `"flags.override"`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureFlags, flags } from "march/managers";

configureFlags({
  user: () => session.userId,
  flags: {
    newCheckout: { percent: 25 },
    darkCharts: true,
    pricing: { variants: { control: 50, annual: 50 } },
  },
});

flags().load(await net.get("/flags")); // remote values win over the rules
// <section feature:newCheckout>…</section>
```

## Sık yapılan hatalar

- Toplamı 100 etmeyen varyant ağırlıkları: toplamın ötesine düşen kişi ilk varyantı alır.
- `user` için her yüklemede rastgele kimlik üretmek: kişi her ziyarette dilim değiştirir.
- Bir bayrağı çevirmek için yeniden yapılandırmak: `load()` ile gelen değerleri atar; `override()` ya da
  `load()` kullanın.
