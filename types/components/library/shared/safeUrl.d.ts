/**
 * 使用者輸入的連結是否安全：只接受 http、https、mailto 與站內相對路徑。
 * 擋掉 javascript:、data:、vbscript: 這類會執行程式或夾帶內容的網址，以及 //evil.com 這種協定相對網址。
 */
export declare function isSafeUrl(url: string): boolean;
