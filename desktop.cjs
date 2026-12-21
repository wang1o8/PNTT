const {app,BrowserWindow}=require('electron')
if(!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(()=>{
const win=new BrowserWindow({width:1440,height:860,minWidth:960,minHeight:580,autoHideMenuBar:true,backgroundColor:'#082226',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}})
win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
win.webContents.on('will-navigate',e=>e.preventDefault())
win.loadFile('dist/index.html')
app.on('second-instance',()=>{win.restore();win.focus()})
})
