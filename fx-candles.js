'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 const frame=$('fxTradingViewFrame');if(!frame)return;
 const symbols={
 BTC:'BINANCE:BTCUSDT',ETH:'BINANCE:ETHUSDT',TON:'BINANCE:TONUSDT',TRX:'BINANCE:TRXUSDT',DOGE:'BINANCE:DOGEUSDT',
 EURUSD:'FX_IDC:EURUSD',GBPUSD:'FX_IDC:GBPUSD',USDJPY:'FX_IDC:USDJPY',USDCHF:'FX_IDC:USDCHF',USDCAD:'FX_IDC:USDCAD',AUDUSD:'FX_IDC:AUDUSD',NZDUSD:'FX_IDC:NZDUSD',EURGBP:'FX_IDC:EURGBP',EURJPY:'FX_IDC:EURJPY',GBPJPY:'FX_IDC:GBPJPY',USDCNH:'FX_IDC:USDCNH',USDTRY:'FX_IDC:USDTRY',
 USDT:'CRYPTOCAP:USDT',GOLD:'OANDA:XAUUSD',SILVER:'OANDA:XAGUSD',
 AFN:'FX_IDC:USDAFN',USD:'FX_IDC:EURUSD',EUR:'FX_IDC:EURUSD',GBP:'FX_IDC:GBPUSD',IRR:'FX_IDC:USDIRR',PKR:'FX_IDC:USDPKR',AED:'FX_IDC:USDAED',SAR:'FX_IDC:USDSAR',TRY:'FX_IDC:USDTRY',CAD:'FX_IDC:USDCAD',AUD:'FX_IDC:AUDUSD',INR:'FX_IDC:USDINR',CNY:'FX_IDC:USDCNY',JPY:'FX_IDC:USDJPY',CHF:'FX_IDC:USDCHF',NOK:'FX_IDC:USDNOK',SEK:'FX_IDC:USDSEK',DKK:'FX_IDC:USDDKK',BDT:'FX_IDC:USDBDT',LKR:'FX_IDC:USDLKR',NPR:'FX_IDC:USDNPR',RUB:'FX_IDC:USDRUB',ZAR:'FX_IDC:USDZAR',BRL:'FX_IDC:USDBRL',MXN:'FX_IDC:USDMXN',SGD:'FX_IDC:USDSGD',MYR:'FX_IDC:USDMYR',THB:'FX_IDC:USDTHB',KRW:'FX_IDC:USDKRW',NZD:'FX_IDC:NZDUSD'
 };
 const labels={BTC:'BTC / USDT',ETH:'ETH / USDT',TON:'TON / USDT',TRX:'TRX / USDT',DOGE:'DOGE / USDT',
 EURUSD:'EUR / USD',GBPUSD:'GBP / USD',USDJPY:'USD / JPY',USDCHF:'USD / CHF',USDCAD:'USD / CAD',AUDUSD:'AUD / USD',NZDUSD:'NZD / USD',EURGBP:'EUR / GBP',EURJPY:'EUR / JPY',GBPJPY:'GBP / JPY',USDCNH:'USD / CNH',USDTRY:'USD / TRY',USDT:'USDT / USD',GOLD:'طلای جهانی / XAUUSD',SILVER:'نقره جهانی / XAGUSD'};
 const intervals={'1m':'1','5m':'5','15m':'15','1h':'60','4h':'240','1d':'D'};
 const names={AFN:'افغانی',USD:'دالر آمریکا',EUR:'یورو',GBP:'پوند',IRR:'ریال ایران',PKR:'روپیه پاکستان',AED:'درهم امارات',SAR:'ریال سعودی',TRY:'لیر ترکیه',CAD:'دالر کانادا',AUD:'دالر استرالیا',INR:'روپیه هند',CNY:'یوان چین',JPY:'ین جاپان',CHF:'فرانک سوییس',NOK:'کرون ناروی',SEK:'کرون سویدن',DKK:'کرون دانمارک',BDT:'تاکای بنگلادش',LKR:'روپیه سریلانکا',NPR:'روپیه نیپال',RUB:'روبل روسیه',ZAR:'رند آفریقای جنوبی',BRL:'رئال برزیل',MXN:'پزوی مکزیک',SGD:'دالر سنگاپور',MYR:'رینگیت مالزی',THB:'بات تایلند',KRW:'وون کوریای جنوبی',NZD:'دالر نیوزیلند'};
 function load(){
  const asset=$('fxChartAsset').value,interval=$('fxChartInterval').value,symbol=symbols[asset];
  $('fxChartPairLabel').textContent=labels[asset]||((names[asset]||asset)+' / USD');
  $('fxChartStatus').textContent=symbol?'در حال بارگذاری کندل…':'نماد در دسترس نیست';
  $('fxChartLast').textContent='—';$('fxChartChange').textContent='منبع: '+(symbol||'ناموجود');
  if(!symbol){frame.removeAttribute('src');return}
  const params=new URLSearchParams({symbol,interval:intervals[interval]||'5',hidesidetoolbar:'1',symboledit:'1',saveimage:'0',toolbarbg:'0a1019',studies:'[]',theme:'dark',style:'1',timezone:'Etc/UTC',withdateranges:'1',hideideas:'1',locale:'en'});
  frame.src='https://www.tradingview.com/widgetembed/?'+params.toString();
  $('fxChartStatus').textContent='نمودار '+asset;
 }
 $('fxChartAsset').addEventListener('change',load);$('fxChartInterval').addEventListener('change',load);
 load();
})();
