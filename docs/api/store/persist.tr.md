`persist(node, key, options?)` bir store düğümünü tarayıcının `localStorage`'ında saklar: son seferde kaydedileni hemen
yükler ve her değişiklikten kısa süre sonra düğümü yeniden kaydeder. Sayfa yenilenince kalması gereken ayarlar, tercihler,
taslaklar ve sepet için kullanın.

## Ne zaman kullanılır

- Sayfadan uzun yaşaması gereken küçük durum (tema, dil, süzgeçler, taslak): **persist**.
- Sorguladığınız büyük ya da yapılı veri (notlar, siparişler, çevrimdışı kayıtlar): IndexedDB kullanan `march/db`
  (`openDb`).
- Bağlantılarla paylaşılsın diye adres çubuğunda olması gereken durum: yönlendiricinin sorgu yardımcıları.
- Oturum içinde geri al/yinele: `history`.

## Nasıl çalışır

Çağrıldığında `persist` `key`'i depolamadan okur ve orada bir şey varsa ayrıştırılan JSON'u `patch` ile düğüme **derin
birleştirir** (iç içe nesneler anahtar anahtar birleşir; diziler ve diğer değerler mevcut olanın yerini alır). Böylece
kayıtlı veride olmayan anahtarlar için düğümün kendi varsayılanları kalır; sonraki sürümde yeni ayar eklemek güvenlidir.

Sonra düğümü dinler. Her değişiklik bir kayıt planlar: `delay` ms (varsayılan **200**) başka değişiklik olmazsa tüm
düğüm `JSON.stringify` ile `key` altına yazılır. Hızlı ardışık değişiklikler (bir alana yazmak) tek yazmaya indirgenir.
İlk kayıt çağrı anında değil, ilk değişiklikte olur: kişi hiçbir şey değiştirmezse hiçbir şey yazılmaz.

- Bir fonksiyon döndürür: çağırınca kaydetmeyi bırakır ve bekleyen yazmayı iptal eder. Kayıtlı değer depoda kalır.
- Hatalar yutulur: okunamayan ya da geçersiz JSON düğümün varsayılanlarını korur; dolu ya da engelli depo (gizli mod,
  kota) yazmayı sessizce atlar.
- Yalnız JSON verisi korunur: `Date` nesneleri dizgi olarak döner, `undefined` ve fonksiyonlar düşer, `Map` ve `Set`
  `{}` olur.
- İhtiyacınız olan **parçayı** saklayın (`app.prefs`), tüm store'u değil: oturumlar, önbellekler ve geçici arayüz
  durumu depoya ait değildir.
- Depo origin ve anahtar başınadır; biçim uyumsuz değişebilirse ayrı, sürümlü bir anahtar kullanın
  (`"myapp:prefs:v2"`).

## Parametreler ve dönüş değeri

- `node`: bir store düğümü (store'un iç içe nesnesi ya da dizisi, veya store'un kendisi).
- `key`: depolama anahtarı.
- `options.storage`: `Storage` arayüzüne sahip herhangi bir nesne (varsayılan `localStorage`; sekme başına tutmak için
  `sessionStorage` verin).
- `options.delay`: kayıt geciktirmesi, milisaniye (varsayılan 200).
- `() => void` döndürür; durdurma fonksiyonu.

## Örnek

```tsx
import { store, persist } from "march/store";

const app = store({ prefs: { theme: "light", compact: false, recent: [] as string[] } });

// Load the saved prefs now, save them 200 ms after each change
persist(app.prefs, "myapp:prefs:v1");

function ThemeToggle() {
  return (
    <button on:click={() => { app.prefs.theme = app.prefs.theme === "light" ? "dark" : "light"; }}>
      Tema: {app.prefs.theme}
    </button>
  );
}
```

## Sık yapılan hatalar

- Sır ya da jeton saklamak: `localStorage` sayfadaki her betik tarafından okunabilir.
- Aynı düğüm ve anahtarda `persist`'i iki kez çağırmak: ikisi de kaydeder ve çakışır; bir kez çağırın.
- Diğer sekmelerin güncellenmesini beklemek: persist yalnızca çağrıldığında bir kez yükler; sekmeler eşit kalacaksa
  `storage` olayını dinleyin.
- Sınıf örnekleri, tarihler ya da map'leri aynen geri almayı beklemek.
