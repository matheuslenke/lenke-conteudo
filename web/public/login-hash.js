// O hash não chega ao servidor: quem abre /#/design sem sessão cai no login. Aqui vai para a página aberta.
if (/^#\/design(\?|$)/.test(location.hash)) location.replace("/design")
