`log(options?)`, `Net`'ten geçen her istek için tek satır yazdıran bir geliştirme middleware'idir: yöntem, URL, durum (ya da
hata mesajı), yanıtın nereden geldiği ve ne kadar sürdüğü. Tarayıcının ağ sekmesini açmadan uygulamanın gerçekte ne
gönderdiğini görmenin en hızlı yoludur.

## Ne zaman kullanılır

- Geliştirirken ya da hata ayıklarken: `if (import.meta.env.DEV) net.use(log())`.
- İstek özetlerini kendi günlükleyicine ya da ekrandaki bir panele göndermek (`out`).
- Gürültüyü tek bir alana daraltmak (`filter`).
- Üretimde telemetri olarak değil: özel veri taşıyabilecek sorgu dizeleri dahil her URL'yi günlükler.

## Parametreler

`log({ out?, filter? })`:

- `out` — `(line: string, ctx: Ctx) => void`. Her satırın gideceği yer. Varsayılan `console.debug(line)`. `ctx`, metinden
  fazlasını istersen tam istek ve yanıtı verir.
- `filter` — `(ctx: Ctx) => boolean`. false dönerse isteği atlar. İstek bittikten sonra çalışır; sunucu yanıt verdiyse `ctx.res` kullanılabilir
  (örneğin `ctx.res?.status`); istek başarısız olduysa hata `ctx.error` üzerindedir; yani
  `filter: (ctx) => !ctx.error` yalnız çalışan istekleri gösterir.

Satır biçimi: başarıda `GET /api/users → 200 network 123ms`; üçüncü parça `ctx.res.from`'dur (`network`, `cache`, `mock`,
`replay`, `run`). Hatada `GET /api/users ✖ HTTP 500 456ms`; ardından hata değişmeden yeniden fırlatılır.

## Nasıl çalışır

`next()`'i sarar; bu yüzden süre kendisinden sonraki tüm middleware'leri ve retry ile timeout adımlarını kapsar ve her
yeniden denemeyi değil, tek bir mantıksal isteği ölçer. Her şeyi ölçmek için ilk, yalnız taşıyıcıyı ölçmek için son
kur. `cache` zincirde `log`'dan önce kuruluysa, `log`'a ulaşmadan önbellekten karşılanan istek görülmez.

## Örnek

```ts
import { net, log, cache } from "march/net";

// Print only non-200 answers and the billing area to a debug panel
net.use(cache(), log({
  filter: (ctx) => ctx.res?.status !== 200 || ctx.req.url.startsWith("/api/billing"),
  out: (line, ctx) => debugPanel.add({ line, id: ctx.id }),
}));

// Default: console.debug for everything
net.use(log());
```

## Sık yapılan hatalar

- `log()`'u üretim derlemesinde bırakmak: her istekte URL'ler ve süreler günlüklenir.
- Satırda istek gövdesini ya da başlıkları görmeyi beklemek: yalnız yöntem, URL, durum ve süre yazılır; gerisi için
  `out` içinde `ctx.req`'i oku.
- `filter` ile istekleri diğer middleware'lerden gizlemeyi beklemek: yalnız bu satırın yazılıp yazılmayacağını belirler.
