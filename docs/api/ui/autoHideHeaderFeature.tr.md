`autoHideHeaderFeature`, `features={{ autoHideHeader: … }}`'un arkasındaki hazır düzen özelliğidir: okuyucu aşağı
kaydırırken yapışkan üst çubuk yukarı kayıp görünmez olur, yukarı kaydırmaya başladığı anda geri gelir. Telefonda okurken
içerik ekranın tüm yüksekliğini kullanır; gezinme ise yukarı doğru küçük bir kaydırma uzaklığındadır. Varsayılan olarak
kapalıdır.

## Ne zaman kullanılır

- `header`'ı olan bir Layout altında, küçük ekranda okuma ağırlıklı sayfalar (makaleler, akışlar).
- Üst çubukta kullanıcının hep görmesi gereken bir şey varsa (sayaç, sepet toplamı) değil; içeriği birçok iç panelde
  kayan uygulamalarda da değil (aşağıya bak).

## Nasıl çalışır

Özelliğin düzenin `header` bölgesine ihtiyacı vardır; üst çubuk yoksa hiçbir şey yapmaz. Belgedeki `scroll` olaylarını
yakalama (capture) aşamasında dinler; böylece hem pencerenin hem sayfadaki herhangi bir elementin kaydırmasını görür.
Her olayda kaydırma konumunu bir öncekiyle karşılaştırır: `after` pikseli geçmiş ve aşağı gidiyorsa üst çubuğa
`data-hidden` koyar (CSS onu `translateY(-100%)` ile yukarı taşır); yukarı gidiyorsa ya da `after`'ın üstündeyse
kaldırır. Odak üst çubuğun içindeyken (bir arama alanı, açık bir menü) hiç gizlenmez. Azaltılmış harekette üst çubuk
yine gizlenip görünür, yalnızca kayma animasyonu olmaz. Özellik durunca dinleyici kaldırılır ve üst çubuk yeniden
görünür.

## Seçenekler

- `after` — üst çubuğun gizlenebilmesi için kaydırılması gereken piksel. Varsayılan `120`.

## Örnek

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";
import { TopBar } from "./top-bar";

// A news site: more room for the article on phones; the bar returns on the way up.
export const NewsLayout = () =>
  <Layout header={<TopBar />} features={{ autoHideHeader: { after: 200 }, readingProgress: true }}>
    <Outlet />
  </Layout>;
```

## Sık yapılan hatalar

- `header`'ı olmayan bir Layout'ta açmak: hiçbir şey olmaz.
- İç kayan kutuları (uzun bir kod bloğu, liste paneli) olan bir ekranda kullanmak: sayfadaki her kaydırma olayı
  görüldüğü için onların kaydırılması da sayılır; okuyucu küçük bir kutuyu kaydırırken üst çubuk gizlenebilir.
- Üst çubuğu kendi `transform`'unla biçimlendirmek: gizleme kuralı da `transform` yazar; bunun yerine içeriğini sar.
