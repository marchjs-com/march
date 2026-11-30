`navDirection(pop?)`, şu an gerçekleşen gezinme için tek bir soruyu yanıtlar: kullanıcı `"forward"` (yeni bir sayfaya) mı
gidiyor, yoksa `"back"` (geçmişte daha eski bir kayda) mı? Sayfa geçişleri yanıtı, animasyonu ileri ya da geri oynatmak için
kullanır. Testler ve yerleşik geçişlerle aynı yanıtı isteyen özel gezinme sarmalayıcıları için dışa açılmıştır; çoğu
uygulama onu hiç çağırmaz.

## Ne zaman kullanılır

- Gezinme çevresindeki kendi animasyonunun yönü yansıtması gerekiyorsa (geri giderken sola kayan özel bir kayma):
  **navDirection**.
- Genel olarak rota değişimlerini canlandırmak: **pageTransitions**; yönü zaten o sorar.
- Kullanıcının nereden geldiğini bilmek (analitik yolu, "geri" düğmesi etiketi): bu değil, yönlendiricinin kendi durumu.

## Nasıl çalışır

Tarayıcı, bir gezinmenin ileri mi geri mi olduğunu sayfaya söylemez; bu yüzden March sayar. Bir geçmiş kaydı ilk görüldüğünde
sırasıyla damgalanır, `history.state.mIdx` (yeni kayıt, sonuncunun bir fazlasını alır). Daha düşük sıralı bir kayda
geçmiş hareketi (`popstate`) "geri"dir; geri kalan her şey "ileri"dir. Sonuç kayıt başına hatırlanır; böylece aynı
gezinme için soran iki çağıran (birlikte değişen sayfa ve adlandırılmış bir outlet) aynı yanıtı alır.

`pop`, bu gezinmenin tarayıcı geçmişinden gelip gelmediğini söyler (geri / ileri düğmeleri ya da `history.go`). Bir bağlantı
tıklaması ya da `navigate()` çağrısı pop değildir, bu yüzden her zaman `"forward"`'dır. Varsayılanı `true`'dur; bir `popstate`
ya da outlet değişimi sırasında soruyorsan istediğin budur.

Çağırmanın küçük bir yan etkisi vardır: henüz sırası olmayan bir kayıt `history.replaceState` ile damgalanır; yani
`history.state`'e bir `mIdx` alanı eklenir. `pageTransitions()` kurulurken sayacı başlatır; bu yüzden yanıt ancak o
yapıldıktan sonra anlamlıdır.

## Parametreler

- `pop` - gezinme geçmiş hareketinden geldiyse `true` (varsayılan), uygulama tetiklediyse `false`.

## Dönüş değeri

`"forward"` ya da `"back"`.

## Örnek

```ts
import { navDirection } from "march/motion";

// A custom navigation wrapper: slide the old page out to the side that matches the direction.
function animatePageOut(page: HTMLElement, fromHistory: boolean) {
  const dir = navDirection(fromHistory);
  const x = dir === "back" ? "100%" : "-100%";
  return page.animate([{ transform: "none" }, { transform: `translateX(${x})` }], { duration: 250 }).finished;
}
```

## Sık yapılan hatalar

- Aynı gezinmede başka bir amaçla ikinci kez çağırıp taze bir yanıt beklemek: yanıt bilerek kayıt başına önbelleğe alınır.
- Uygulamanın başlattığı bir gezinme için `pop = true` vermek: yeni kayıt sonuncunun bir fazlasıyla damgalanır, yine
  `"forward"` yanıtı verir; ama `false` niyeti belli eder ve karşılaştırmayı atlar.
- `pageTransitions()` çalışmadan önce kullanmak: sayaç henüz başlatılmamıştır, yanıt pek bir şey ifade etmez.
