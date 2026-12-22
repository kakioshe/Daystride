import type {Metadata, Viewport} from "next";
import "./globals.css";
export const metadata:Metadata={
  title:"Daystride — daily fitness & planner",
  description:"Your personal daily activity, training, nutrition and calendar dashboard.",
  applicationName:"Daystride",
  manifest:"/manifest.webmanifest",
  appleWebApp:{capable:true,title:"Daystride",statusBarStyle:"default"},
  icons:{
    icon:[{url:"/favicon.svg",type:"image/svg+xml"},{url:"/icon-192.png",type:"image/png",sizes:"192x192"}],
    apple:[{url:"/apple-touch-icon.png",type:"image/png",sizes:"180x180"}]
  }
};
export const viewport:Viewport={themeColor:"#edf2ee",viewportFit:"cover"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
