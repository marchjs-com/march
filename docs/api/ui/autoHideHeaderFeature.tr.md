`autoHideHeaderFeature`, `features={{ autoHideHeader: … }}`'un arkasındaki hazır düzen özelliğidir: okuyucu aşağı
kaydırırken yapışkan üst çubuk yukarı kayıp görünmez olur, yukarı kaydırmaya başladığı anda geri gelir. Telefonda okurken
içerik ekranın tüm yüksekliğini kullanır; gezinme ise yukarı doğru küçük bir kaydırma uzaklığındadır. Varsayılan olarak
kapalıdır.

## Ne zaman kullanılır

- `header`'ı olan bir Layout altında, küçük ekranda okuma ağırlıklı sayfalar (makaleler, akışlar).
- Üst çubukta kullanıcının hep görmesi gereken bir şey varsa (sayaç, sepet toplamı) değil; içeriği sayfada değil iç
  panellerde kayan uygulamalarda da değil (üst çubuk yalnız sayfanın kaydırmasını izler).

## Nasıl çalışır

Özelliğin düzenin `header` bölgesine ihtiyacı vardır; üst çubuk yoksa hiçbir şey yapmaz. Yalnız sayfanın kendi
kaydırmasını (pencere ya da belge) izler; sayfa içindeki bir kutunun kaydırılması sayılmaz.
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
- İçeriğin sayfada değil bir panelin içinde kaydığı bir ekranda kullanmak: yalnız sayfanın kaydırması izlendiği için üst
  çubuk hiç gizlenmez. Kayan bir sayfanın içindeki küçük bir kutunun (uzun kod bloğu, liste) kaydırılması yok sayılır.
- Üst çubuğu kendi `transform`'unla biçimlendirmek: gizleme kuralı da `transform` yazar; bunun yerine içeriğini sar.
