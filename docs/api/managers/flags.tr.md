`flags()` uygulamanın özellik bayraklarını döndürür: bir özelliğin yeni sürüm çıkarmadan çalışma zamanında açık mı
kapalı mı olacağına karar veren adlandırılmış anahtarlar. Bir bayrak sabit bir değer, yüzdeye dayalı kademeli açılış
("kullanıcıların %25'i"), adlandırılmış varyantlı bir A/B deneyi, kendi hesapladığınız bir koşul ya da sunucunuzdan
gelen bir değer olabilir. Test için bir bayrağı yalnızca kendi cihazınızda da zorlayabilirsiniz.

## Ne zaman kullanılır

- Kodu kapalı yayınlayıp sonra, ya da yalnızca bazı kullanıcılar için açmak: `flags().on("newCheckout")`.
- Deney yürütmek: `flags().variant("pricing")` `"control"`, `"annual"` gibi değerler döndürür.
- QA'nın ya da bir geliştiricinin bayrağı yerelde zorlaması: `flags().override("newCheckout", true)`.
- Yetki ("bu kullanıcı yapabilir mi?") için erişim API'sini, kullanıcı ayarları için `persisted()` kullanın. Bayrak
  bir ürün anahtarıdır, güvenlik denetimi değil.

## Nasıl çalışır

Kuralları bir kez `configureFlags({ flags, user, overrideKey })` ile yapılandırırsınız; `flags()` sonra tek örneği
döndürür. Her ad için değer, aşağıdakilerden var olan ilkidir:

1. yerel bir **override** (`override(name, value)`); `overrideKey` anahtarıyla (varsayılan `"flags.override"`, depo
   önekiyle) yerel depoda saklanır, sayfa yenilense de kalır;
2. `load({ name: value })` ile yüklenen **uzak** değer;
3. **kural**: `true` / `false`; `{ percent: n }` (kararlı kova numarası 0..99 `n`'den küçük olan kullanıcılar için
   açık); `{ when: () => boolean }` (her okumada hesaplanır, içindeki sinyaller sonucu reaktif yapar);
   `{ variants: { control: 50, annual: 50 } }` (kovaya göre bir varyant; ağırlıklar toplamı 100 olması gereken yüzdelerdir).

Kova, bayrak adının (ya da `salt`'ın) ve kullanıcı kimliğinin özetinden çıkar; aynı kişi hep aynı yanıtı alır. Kimlik,
yapılandırmadaki `user()` ya da yerel depoda tutulan rastgele bir kimliktir. Bilinmeyen bayrak `false`'tur.

Okumalar reaktiftir: `on()`, `value()`, `variant()` ve `list()` bir override ya da uzak değer değişince bağlamaları
günceller. Her bayrağın ilk okunuşu analitiğin dinleyebileceği bir `flags:exposure` olayı (ad, değer, kaynak) yayımlar.
`feature:name` şablon özniteliği öğeyi yalnızca bayrak açıkken gösterir (kapalıyken `feature:name={false}`, bir varyant
için `feature:name="annual"`).

## Metotlar

- `on(name)` — değer `true` ya da `"off"` / `"control"` dışında bir varyant ise `true`.
- `value(name)` — `true`, `false` ya da varyant adı.
- `variant(name)` — değer, metin olarak.
- `override(name, value | null)` — burada değeri zorlar; `null` override'ı kaldırır. `clearOverrides()` hepsini kaldırır.
- `load(values)` — uzak değerleri ayarlar; önceki uzak kümenin yerine geçer.
- `list()` — her bayrak `{ name, value, source: "rule" | "remote" | "override", rule }` olarak, yönetim paneli için.
- `user()` — kademeli açılışta kullanılan kimlik.

## Örnek

```tsx
import { flags, configureFlags } from "march/managers";

configureFlags({
  user: () => currentUser().id,
  flags: {
    newCheckout: { percent: 25 },
    searchV2: { when: () => hasRole("beta") },
    pricing: { variants: { control: 50, annual: 50 } },
  },
});

export function Checkout() {
  return (
    <>
      <section feature:newCheckout>New checkout</section>
      <section feature:newCheckout={false}>Old checkout</section>
      <If when={() => flags().variant("pricing") === "annual"}>
        <p>Pay yearly and save 20 %</p>
      </If>
    </>
  );
}
```

## Sık yapılan hatalar

- Bayrağı güvenlik için kullanmak. Kullanıcı kendi tarayıcısında override ayarlayabilir; yetkiyi sunucuda denetleyin.
- Toplamı 100 etmeyen varyant ağırlıkları: artan kullanıcılar ilk varyantı alır.
- Oturumlar arasında `user` değiştirmek: yeni kimlik kişiyi başka bir kovaya taşır ve farklı bir varyant görür.
