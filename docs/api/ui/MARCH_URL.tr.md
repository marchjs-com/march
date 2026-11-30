`MARCH_URL`, "MarchJS" bağlantılarının işaret ettiği tek adrestir. `MadeWithMarch` rozeti, konsol başlığı ve March'ın
"March ile yapıldı" diyen her yeri bu tek sabiti okur; böylece hedef tek yerden değiştirilebilir. Şu an projenin
deposudur: `https://github.com/marchjs-com/march`; ürün sitesi yayına girince oraya taşınacak.

## Ne zaman kullanılır

- Kendi "Made with March" bağlantını yerleşik rozetle aynı yere vermek: `href={MARCH_URL}`.
- Sayfaya standart rozeti koymak: bu adresi zaten kullanan **MadeWithMarch**'i kullan (`href` prop'u onu geçersiz
  kılar).
- Dokümantasyona ya da belirli bir sayfaya bağlamak: o adresi kendin yaz; bu sabit yalnızca projenin ön kapısıdır.

## Nasıl çalışır

Düz bir metin sabitidir; fonksiyon değildir ve reaktif değildir: `export const MARCH_URL = "https://github.com/…"`.
Ortamdan okunmaz ve çalışma zamanında değiştirilemez. `MadeWithMarch` onu kendi modülünden yeniden dışa aktarır; bu
yüzden `import { MARCH_URL } from "march/ui"` çalışır.

## Değer

Bir `string`: mutlak bir `https` adresi.

## Örnek

```tsx
import { MARCH_URL } from "march/ui";

function Footer() {
  return <footer class="footer">
    <small>
      Built with <a href={MARCH_URL} rel="noopener" target="_blank">MarchJS</a>
    </small>
  </footer>;
}
```

## Sık yapılan hatalar

- Adresi kendi koduna kopyalamak: March taşıdığında kopyan geride kalır. Sabiti içe aktar.
- Onu genel olarak geçersiz kılmayı beklemek: bunun yerine tek `MadeWithMarch` örneğinin `href` prop'unu ayarla.
