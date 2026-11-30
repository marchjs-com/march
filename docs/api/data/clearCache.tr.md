`clearCache()`, `query()`'nin önbelleğe aldığı tüm veriyi, bütün anahtarlar için birden atar. Önbellekteki verinin artık
görülmemesi gerektiğinde kullan; tipik olarak **çıkış** ya da hesap değiştirme sırasında, böylece aynı cihazı kullanan
sonraki kişi öncekinin verisini ekranda bir an bile görmez.

## Ne zaman kullanılır

- Çıkış, hesap ya da kiracı değiştirme, "verilerimi sil".
- Bir değişiklikten sonra **bazı** verileri tazelemek: `invalidate(prefix)` (ekrandaki sorguları da yeniden çeker).
- Tek bir sorguyu yeniden okumak: `query.refetch()`.

## Nasıl çalışır

`query()`, bir anahtardan son sonuca (ve hâlâ süren bir isteğe) giden ortak bir önbellek tutar. `clearCache()` bu haritayı
boşaltır. Şu an var olan sorgulara etkisi:

- Ekrandaki sorgular zaten gösterdikleri veriyi korur ve kendiliğinden yeniden **çekmez**; bir sonraki çalışışlarında
  (anahtar değişimi, odak ile yeniden çekme, `refetch()`) önbellekte bir şey bulamazlar.
- Zaten uçuşta olan bir istek çalışmaya devam eder ve bittiğinde sonucunu yeniden saklar.
- Sonradan oluşturulan yeni sorgular sıfırdan başlar ve veri çeker.

Ekranı da temizlemek için sorguları yeniden kuran bir şey yap (başka sayfaya git, farklı bir dalı çiz) ya da onlarda
`refetch()` çağır; önbelleği **ondan önce** temizle.

## Dönüş değeri

`void`.

## Örnek

```ts
import { clearCache, setAccess } from "march/data";
import { navigate } from "march/router";

export async function signOut() {
  await fetch("/api/sign-out", { method: "POST" });
  setAccess(null);   // forget who the person was
  clearCache();      // forget what they had loaded
  await navigate("/login");
}
```

## Sık yapılan hatalar

- Görünen sorguların boşalmasını ya da yenilenmesini beklemek: yeniden çalışana dek verilerini korurlar.
- Bir mutasyondan sonra tazelemek için kullanmak: her şeyi atar; `invalidate("users")` hedeflidir ve yeniden çeker.
