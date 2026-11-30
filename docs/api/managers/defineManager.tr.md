`defineManager`, March'taki her yöneticinin (manager) kurulduğu fabrikadır. Yönetici, uygulamada tek bir kez bulunan
servistir: viewport, onay (consent) kaydı, kısayollar, bildirim kutusu. `defineManager(name, create, defaults)` verdiğin
`create` fonksiyonunu sarar; servis ilk `get()` çağrısında tembel olarak kurulur, genel olarak yapılandırılır, olaylarla
izlenebilir ve temiz kapatılır. Kendi yöneticini yazmak için kullanırsın; hazır olanlar için `viewport()`, `hotkeys`,
`dispose…()` gibi erişicileri çağırırsın, onlar bu fonksiyonun döndürdüğü nesnenin ince sarmalayıcılarıdır.

## Ne zaman kullanılır

- Uygulamada bir kez bulunması gereken, dinleyici, zamanlayıcı ya da durum tutan servis (websocket merkezi, bağlantı
  izleyicisi, saat): **defineManager**.
- Tek bir bileşene ya da ekrana ait durum: bileşenin içinde sıradan bir sinyal. Yöneticiler kimsenin iki kez
  oluşturmaması gereken şeyler içindir.
- Yalnızca varsayılanı ve ayarlayıcısı olan bir değer: modül düzeyinde bir `signal`. Yönetici, servisin başlatılacak
  ve durdurulacak bir şeyi olduğunda anlamlıdır.

## Nasıl çalışır

`defineManager`, bir `Manager<T, C>` tutamağı döndürür. Biri `get()` çağırana kadar hiçbir şey çalışmaz.

- `get()`, `create(config)` fonksiyonunu **kendi reaktif kökünde** (izlenmeyen, sahibi olmayan) bir kez çalıştırır ve
  sonucu saklar. Örnek, ilk soran bileşenden uzun yaşar ve içinde oluşturulanlar o bileşence izlenmez. `managers`
  kanalına `<name>:start` olayı gönderilir.
- `get()` ayrıca içeride bir sürüm sinyalini okur. Bir bağlama ya da etkinin içinde çağrılırsa, o bağlama yöneticiyi
  takip eder: `configure()` veya `dispose()` sonrası yeniden çalışır ve yeni örneği alır.
- `configure(kısmi)` yapılandırmaya yüzeysel birleştirme yapar ve **canlı örneği dispose eder**. Sonraki `get()` yeni
  yapılandırmayla yeni örnek kurar. Yapılandırmayı açılışta, yönetici kullanılmadan önce yap; eski örneğin durumu
  kaybolur.
- `dispose()`, örneğin kendi `dispose()` metodunu (varsa) çağırır, örneği unutur, `<name>:dispose` olayını gönderir ve
  sürümü artırır. Canlı örnek yoksa hiçbir şey yapmaz. Yönetici reaktif kökü senin yerine kapatmaz: `create`'in başlattığı
  her zamanlayıcıyı, dinleyiciyi ve etkiyi kendi `dispose()`'un durdurmalıdır.
- `alive()` örneğin var olup olmadığını söyler; `config()` birleştirilmiş yapılandırmayı verir; `name` verdiğin addır.

Olaylar geri çağırmayla değil kanallarla ilerler: `emit(name, type, detail)` olayı `managers` kanalına (konu
`<name>:<type>`, son 50 olay geç gelen dinleyicilere tekrar oynatılır) ve `managers.<name>` kanalına yayınlar.
`onManager("name:*", fn)` ile dinlenir.

## Parametreler

- `name` — benzersiz bir metin ("viewport", "clock"). Olay konularının ve devtools'taki sinyal adlarının önekidir.
- `create` — `(config: C) => T`. Örneği kurar. `T` herhangi bir şey olabilir; `dispose()` metodu varsa yönetici onu
  çağırır. `create`, birleştirilmiş yapılandırmayı değer olarak alır; yani kuruluş andaki hâlini görür.
- `defaults` — `C`, başlangıç yapılandırması. `configure` bunun bir kopyası üzerine birleştirir; verdiğin nesne
  değiştirilmez.

## Dönüş değeri

`name`, `get()`, `alive()`, `configure(config)`, `config()` ve `dispose()` içeren bir `Manager<T, C>`.

## Örnek

```ts
import { signal } from "march";
import { defineManager, onManager } from "march/managers";

interface ClockConfig { interval: number }

function createClock(cfg: ClockConfig) {
  const now = signal(Date.now());
  const id = setInterval(() => now.set(Date.now()), cfg.interval);
  // dispose must undo everything create started
  return { now, dispose: () => clearInterval(id) };
}

export const clockManager = defineManager("clock", createClock, { interval: 1000 });
export const clock = () => clockManager.get();
export const configureClock = (c: Partial<ClockConfig>) => clockManager.configure(c);

// in a component: re-renders every second, and follows configureClock() automatically
// <p>{new Date(clock().now()).toLocaleTimeString()}</p>

// somewhere else: watch the lifecycle
onManager("clock:*", (m) => console.log(m.topic)); // "clock:start", "clock:dispose"
```

## Sık yapılan hatalar

- `create`'te zamanlayıcı ya da dinleyici başlatıp `dispose()`'a eklememek: `configure()` sonrası eski örnek yeninin
  yanında çalışmaya devam eder.
- Uygulamanın ortasında `configure()` çağırıp durumun korunmasını beklemek: örnek dispose edilir ve yeniden kurulur.
- Yöneticiyi bileşenin içinde tanımlamak: yönetici uygulama geneldir. Modül düzeyinde bir kez tanımla.
- Örneği bir kez okuyup saklamak (`const c = clock()` modül düzeyinde): yeniden yapılandırmadan sonra dispose edilmiş
  örneği tutarsın. Erişiciyi kullandığın yerde çağır.
