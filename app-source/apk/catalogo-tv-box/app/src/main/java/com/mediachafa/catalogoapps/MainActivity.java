package com.mediachafa.catalogoapps;

import android.app.Activity;
import android.app.DownloadManager;
import android.app.AlertDialog;
import android.app.Dialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.graphics.Matrix;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.RadialGradient;
import android.graphics.LinearGradient;
import android.graphics.Shader;
import android.graphics.ColorFilter;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.text.InputType;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.AutoCompleteTextView;
import android.widget.ArrayAdapter;
import android.widget.Spinner;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String API="https://velxgwkujcabdaxbppyj.supabase.co/rest/v1/";
    private static final String KEY="sb_publishable_fbyju-9gVuWpbLwhz7Ki9w_6mWg593-";
    private static final String STORAGE="https://mediachafa-storage.nxmollpy.workers.dev/apps/file/";
    private static final int PAGE_SIZE=4;
    private final ExecutorService io=Executors.newFixedThreadPool(4);
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final List<AppItem> allApps=new ArrayList<>(), shownApps=new ArrayList<>();
    private final List<Category> categories=new ArrayList<>();
    private final java.util.Map<String,BitmapCache> imageCache=new java.util.HashMap<>();
    private SharedPreferences prefs;
    private LinearLayout categoryRow, cardsContainer, pageRow;
    private EditText search;
    private TextView count, live;
    private String selectedCategory="all";
    private int page=1;
    private DownloadManager dm;
    private boolean loading=false;
    private volatile java.util.Set<String> installedPackages=java.util.Collections.emptySet();
    private volatile boolean installedScanRunning=false;
    private volatile boolean installedRescanRequested=false;

    static class AppItem { String id,name,description,categoryId,packageName,downloadUrl; long size; }
    static class Category { String id,name; }
    static class BitmapCache { android.graphics.Bitmap bitmap; }

    @Override public void onCreate(Bundle state){super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(5,18,48)); getWindow().setNavigationBarColor(Color.rgb(2,8,24));
        prefs=getSharedPreferences("knmollpy_downloads",MODE_PRIVATE); dm=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);
        buildUi(); refreshInstalledApps(); loadCatalog(); handler.postDelayed(refreshLoop,12000); handler.postDelayed(installedLoop,30000);
    }

    private int dp(float n){return (int)(n*getResources().getDisplayMetrics().density+.5f);}
    private GradientDrawable bg(int color,int stroke,int radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));if(stroke!=0)d.setStroke(dp(1),stroke);return d;}
    private GradientDrawable outlineBg(int color,int stroke,int radius){GradientDrawable d=bg(color,stroke,radius);d.setGradientType(GradientDrawable.LINEAR_GRADIENT);return d;}
    private TextView text(String value,int size,int color,boolean bold){TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(color);t.setTypeface(Typeface.create(bold?"sans-serif-medium":"sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));t.setIncludeFontPadding(false);return t;}
    private void buildUi(){
        FrameLayout screen=new FrameLayout(this);
        ImageView wallpaper=new ImageView(this);
        wallpaper.setImageResource(com.mediachafa.catalogoapps.R.drawable.catalog_wallpaper);
        wallpaper.setScaleType(ImageView.ScaleType.CENTER_CROP);
        screen.addView(wallpaper,new FrameLayout.LayoutParams(-1,-1));
        View readabilityShade=new View(this);readabilityShade.setBackgroundColor(0x39020a18);
        screen.addView(readabilityShade,new FrameLayout.LayoutParams(-1,-1));
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setBackgroundColor(Color.TRANSPARENT);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(14),dp(18),dp(14),dp(24));
        root.setBackgroundColor(Color.TRANSPARENT);
        scroll.addView(root);screen.addView(scroll,new FrameLayout.LayoutParams(-1,-1));setContentView(screen);

        LinearLayout header=new LinearLayout(this);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(10),dp(8),dp(9),dp(8));
        header.setBackground(bg(0xe6091b32,0xff456887,15));
        header.setElevation(dp(3));
        ImageView coin=new ImageView(this);
        coin.setImageResource(com.mediachafa.catalogoapps.R.drawable.knmollpy_icon);
        coin.setScaleType(ImageView.ScaleType.CENTER_CROP);
        header.addView(coin,new LinearLayout.LayoutParams(dp(34),dp(34)));
        LinearLayout brandBox=new LinearLayout(this);
        brandBox.setOrientation(LinearLayout.VERTICAL);
        brandBox.setGravity(Gravity.CENTER_VERTICAL);
        brandBox.setPadding(dp(9),0,0,0);
        TextView brand=text("KNMOLLPY",12,0xfff2f7fc,true);
        brand.setLetterSpacing(.10f);
        brandBox.addView(brand);
        TextView brandSub=text("CATÁLOGO ANDROID",8,0xff9cb2c8,true);
        brandSub.setLetterSpacing(.07f);
        brandBox.addView(brandSub);
        LinearLayout.LayoutParams brandLp=new LinearLayout.LayoutParams(0,dp(40),1);
        header.addView(brandBox,brandLp);

        LinearLayout github=new LinearLayout(this);
        github.setGravity(Gravity.CENTER);
        github.setPadding(dp(9),dp(7),dp(10),dp(7));
        github.setBackground(bg(0xff102a43,0xff42617d,11));
        ImageView githubMark=new ImageView(this);
        githubMark.setImageResource(com.mediachafa.catalogoapps.R.drawable.github_mark);
        githubMark.setScaleType(ImageView.ScaleType.FIT_CENTER);
        github.addView(githubMark,new LinearLayout.LayoutParams(dp(19),dp(19)));
        TextView githubName=text("knmollpy",10,0xffe1edf8,true);
        github.addView(githubName);
        LinearLayout.LayoutParams githubLp=new LinearLayout.LayoutParams(-2,dp(36));
        githubLp.leftMargin=dp(4);
        header.addView(github,githubLp);
        github.setContentDescription("Abrir GitHub de knmollpy");
        github.setOnClickListener(v->openGithubProfile());

        FrameLayout mail=new FrameLayout(this);
        mail.setBackground(bg(0xff174d78,0xff5b91b7,11));
        ImageView mailIcon=new ImageView(this);
        mailIcon.setImageResource(com.mediachafa.catalogoapps.R.drawable.mail_outline);
        mailIcon.setScaleType(ImageView.ScaleType.FIT_CENTER);
        FrameLayout.LayoutParams mailIconLp=new FrameLayout.LayoutParams(dp(19),dp(19),Gravity.CENTER);
        mail.addView(mailIcon,mailIconLp);
        mail.setContentDescription("Enviar mensaje sobre una aplicación");
        LinearLayout.LayoutParams mailLp=new LinearLayout.LayoutParams(dp(36),dp(36));
        mailLp.leftMargin=dp(5);
        header.addView(mail,mailLp);
        mail.setOnClickListener(v->showAppReportDialog());
        root.addView(header);

        live=text("●  CONECTANDO",9,0xffadc4d9,true);live.setLetterSpacing(.06f);LinearLayout.LayoutParams liveLp=new LinearLayout.LayoutParams(-1,-2);liveLp.bottomMargin=dp(12);root.addView(live,liveLp);
        TextView title=text("Catálogo de aplicaciones",22,0xfff4f7fb,true);root.addView(title);
        TextView subtitle=text("Android  /  TV Box",11,0xffbbcad8,false);LinearLayout.LayoutParams sp=new LinearLayout.LayoutParams(-1,-2);sp.bottomMargin=dp(16);root.addView(subtitle,sp);

        Button aiCatalogButton=smallButton("✦   Preguntale a la IA del catálogo");
        aiCatalogButton.setTextSize(12);
        aiCatalogButton.setMinHeight(dp(46));
        aiCatalogButton.setMinimumHeight(dp(46));
        aiCatalogButton.setBackground(bg(0xff174d78,0xff70aee0,11));
        LinearLayout.LayoutParams aiCatalogLp=new LinearLayout.LayoutParams(-1,dp(46));
        aiCatalogLp.bottomMargin=dp(12);
        root.addView(aiCatalogButton,aiCatalogLp);
        aiCatalogButton.setOnClickListener(v->showCatalogAiDialog());
        search=new EditText(this);search.setSingleLine(true);search.setTextSize(13);search.setHint("Buscar una aplicación…");search.setHintTextColor(0xff8aa9d1);search.setTextColor(Color.WHITE);search.setPadding(dp(14),0,dp(14),0);search.setBackground(bg(0xe60b2036,0xff4d6f8c,11));search.setElevation(dp(1));root.addView(search,new LinearLayout.LayoutParams(-1,dp(46)));
        search.addTextChangedListener(new android.text.TextWatcher(){public void beforeTextChanged(CharSequence s,int st,int c,int a){}public void onTextChanged(CharSequence s,int st,int before,int count){page=1;render();}public void afterTextChanged(android.text.Editable e){}});
        HorizontalScrollView catsScroll=new HorizontalScrollView(this);catsScroll.setHorizontalScrollBarEnabled(false);categoryRow=new LinearLayout(this);categoryRow.setOrientation(LinearLayout.HORIZONTAL);categoryRow.setPadding(0,dp(12),0,dp(12));catsScroll.addView(categoryRow);root.addView(catsScroll);
        count=text("Cargando catálogo…",10,0xffb6d2f4,false);LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-1,-2);cp.bottomMargin=dp(10);root.addView(count,cp);
        cardsContainer=new LinearLayout(this);cardsContainer.setOrientation(LinearLayout.VERTICAL);root.addView(cardsContainer);
        pageRow=new LinearLayout(this);pageRow.setGravity(Gravity.CENTER);pageRow.setPadding(0,dp(16),0,0);root.addView(pageRow);
        LinearLayout qrCard=new LinearLayout(this);
        qrCard.setOrientation(LinearLayout.VERTICAL);
        qrCard.setPadding(dp(15),dp(14),dp(15),dp(14));
        qrCard.setBackground(bg(0xe6091b32,0xff52738f,15));
        qrCard.setElevation(dp(3));
        LinearLayout.LayoutParams qrCardLp=new LinearLayout.LayoutParams(-1,-2);
        qrCardLp.topMargin=dp(38);
        root.addView(qrCard,qrCardLp);
        TextView qrTitle=text("COMPARTIR APLICACIONES",10,0xfff0f6fc,true);
        qrTitle.setLetterSpacing(.12f);
        qrCard.addView(qrTitle);
        TextView qrSubtitle=text("Creá un código QR para descargar una APK desde otro celular.",11,0xffa9c0d5,false);
        LinearLayout.LayoutParams qrSubtitleLp=new LinearLayout.LayoutParams(-1,-2);
        qrSubtitleLp.topMargin=dp(5);
        qrSubtitleLp.bottomMargin=dp(12);
        qrCard.addView(qrSubtitle,qrSubtitleLp);
        Button createQr=smallButton("▦   Crear QR de descarga");
        createQr.setTextSize(12);
        createQr.setMinHeight(dp(46));
        createQr.setMinimumHeight(dp(46));
        createQr.setBackground(bg(0xff245f89,0xff77afd4,10));
        qrCard.addView(createQr,new LinearLayout.LayoutParams(-1,dp(46)));
        createQr.setOnClickListener(v->showQrAppPicker());
    }

    private void loadCatalog(){if(loading)return;loading=true;live.setText("● Sincronizando");io.execute(()->{try{
        JSONArray appJson=request("android_apps?select=id,name,apk_size_bytes,description,category_id,package_name,download_url,created_at&order=created_at.desc");
        JSONArray catJson=request("android_app_categories?select=id,name,sort_order&order=sort_order.asc,name.asc");
        List<AppItem> newApps=new ArrayList<>();for(int i=0;i<appJson.length();i++){JSONObject o=appJson.getJSONObject(i);AppItem a=new AppItem();a.id=o.optString("id");a.name=o.optString("name");a.description=o.optString("description");a.categoryId=o.optString("category_id");a.packageName=o.optString("package_name");a.downloadUrl=o.optString("download_url");a.size=o.optLong("apk_size_bytes");newApps.add(a);}
        List<Category> newCats=new ArrayList<>();for(int i=0;i<catJson.length();i++){JSONObject o=catJson.getJSONObject(i);Category c=new Category();c.id=o.optString("id");c.name=o.optString("name");newCats.add(c);}
        runOnUiThread(()->{allApps.clear();allApps.addAll(newApps);categories.clear();categories.addAll(newCats);if(!"all".equals(selectedCategory)&&!hasCategory(selectedCategory))selectedCategory="all";live.setText("● En vivo");loading=false;render();refreshInstalledApps();});
    }catch(Exception e){runOnUiThread(()->{loading=false;live.setText("● Sin conexión");count.setText("No se pudo cargar el catálogo · tocá para reintentar");count.setOnClickListener(v->loadCatalog());});}});}

    private void showCatalogAiDialog(){
        Dialog dialog=new Dialog(this);
        LinearLayout panel=new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(14),dp(14),dp(14),dp(12));
        panel.setBackground(bg(0xff260b12,0xffa84459,18));
        panel.setMinimumHeight(dp(300));

        LinearLayout header=new LinearLayout(this);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(2),dp(2),dp(2),dp(10));
        LinearLayout titleBox=new LinearLayout(this);
        titleBox.setOrientation(LinearLayout.VERTICAL);
        titleBox.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
        TextView title=text("KNMOLLPY IA",16,0xfffff4f6,true);
        title.setLetterSpacing(.06f);
        titleBox.addView(title);
        TextView subtitle=text("Asistente del catálogo Android / TV Box",10,0xffffc0cb,false);
        LinearLayout.LayoutParams subtitleLp=new LinearLayout.LayoutParams(-1,-2);
        subtitleLp.topMargin=dp(3);
        titleBox.addView(subtitle,subtitleLp);
        header.addView(titleBox);
        Button close=smallButton("Cerrar");
        close.setTextSize(10);
        close.setBackground(bg(0xff8f293f,0xffff9bad,10));
        header.addView(close,new LinearLayout.LayoutParams(-2,dp(36)));
        panel.addView(header);

        ScrollView chatScroll=new ScrollView(this);
        chatScroll.setFillViewport(false);
        chatScroll.setVerticalScrollBarEnabled(true);
        chatScroll.setBackground(bg(0xff1b080e,0xff8f3045,12));
        LinearLayout messages=new LinearLayout(this);
        messages.setOrientation(LinearLayout.VERTICAL);
        messages.setPadding(dp(10),dp(10),dp(10),dp(10));
        chatScroll.addView(messages);
        LinearLayout.LayoutParams chatLp=new LinearLayout.LayoutParams(-1,0,1);
        chatLp.bottomMargin=dp(10);
        panel.addView(chatScroll,chatLp);

        TextView welcome=text("¡Hola! Primero reviso las aplicaciones y sus datos en el catálogo. Si falta información, también puedo buscarla en fuentes externas y aclararte de dónde sale.",13,0xfffff0f2,false);
        welcome.setPadding(dp(12),dp(11),dp(12),dp(11));
        welcome.setBackground(bg(0xff4a1724,0xffbd5269,13));
        messages.addView(welcome,new LinearLayout.LayoutParams(-1,-2));

        LinearLayout composer=new LinearLayout(this);
        composer.setGravity(Gravity.CENTER_VERTICAL);
        EditText input=new EditText(this);
        input.setTextSize(14);
        input.setTextColor(Color.WHITE);
        input.setHintTextColor(0xffffb3c0);
        input.setHint("Escribí tu pregunta acá…");
        input.setSingleLine(false);
        input.setMaxLines(4);
        input.setMaxHeight(dp(112));
        input.setMinHeight(dp(52));
        input.setGravity(Gravity.TOP|Gravity.START);
        input.setHorizontallyScrolling(false);
        input.setPadding(dp(12),dp(10),dp(12),dp(10));
        input.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_CAP_SENTENCES|InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        input.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_SEND|android.view.inputmethod.EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        input.setBackground(bg(0xff4b1623,0xffd45d74,11));
        composer.addView(input,new LinearLayout.LayoutParams(0,-2,1));
        Button send=smallButton("Enviar");
        send.setTextSize(11);
        send.setBackground(bg(0xffa02d46,0xffff9aaa,10));
        LinearLayout.LayoutParams sendLp=new LinearLayout.LayoutParams(dp(76),dp(52));
        sendLp.leftMargin=dp(7);
        composer.addView(send,sendLp);
        panel.addView(composer);

        ArrayList<JSONObject> chatHistory=new ArrayList<>();
        Runnable sendAction=()->{
            String question=input.getText().toString().trim();
            if(question.isEmpty()||!send.isEnabled())return;
            input.setText("");
            sendCatalogAiMessage(question,chatHistory,messages,chatScroll,send,dialog);
        };
        send.setOnClickListener(v->sendAction.run());
        input.setOnEditorActionListener((v,actionId,event)->{
            if(actionId==android.view.inputmethod.EditorInfo.IME_ACTION_SEND ||
               (event!=null&&event.getKeyCode()==android.view.KeyEvent.KEYCODE_ENTER&&event.getAction()==android.view.KeyEvent.ACTION_DOWN)){
                sendAction.run();return true;
            }
            return false;
        });
        close.setOnClickListener(v->dialog.dismiss());

        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        dialog.setContentView(panel);
        dialog.setCancelable(true);
        dialog.show();
        Window window=dialog.getWindow();
        if(window!=null){
            window.setBackgroundDrawableResource(android.R.color.transparent);
            window.setLayout((int)(getResources().getDisplayMetrics().widthPixels*.96f),(int)(getResources().getDisplayMetrics().heightPixels*.90f));
            window.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE|android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
        }
    }

    private void sendCatalogAiMessage(String question,ArrayList<JSONObject> history,LinearLayout messages,ScrollView scroll,Button send,Dialog dialog){
        TextView userBubble=text(question,13,0xfff7fbff,false);
        userBubble.setPadding(dp(12),dp(10),dp(12),dp(10));
        userBubble.setBackground(bg(0xffa12d48,0xffff91a5,13));
        LinearLayout userRow=new LinearLayout(this);
        userRow.setGravity(Gravity.END);
        userRow.addView(userBubble,new LinearLayout.LayoutParams(-2,-2));
        LinearLayout.LayoutParams userRowLp=new LinearLayout.LayoutParams(-1,-2);
        userRowLp.bottomMargin=dp(8);
        messages.addView(userRow,userRowLp);
        scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));

        JSONArray previous=new JSONArray();
        int start=Math.max(0,history.size()-8);
        for(int i=start;i<history.size();i++)previous.put(history.get(i));
        send.setEnabled(false);
        send.setText("...");
        io.execute(()->{
            String answer=null,error=null;
            try{
                JSONObject payload=new JSONObject();
                payload.put("question",question);
                payload.put("history",previous);
                JSONObject response=postCatalogAi(payload);
                answer=response.optString("answer","");
                if(answer.trim().isEmpty())throw new Exception("Gemini no devolvió una respuesta.");
            }catch(Exception e){error=e.getMessage()==null?"No se pudo conectar con la IA.":e.getMessage();}
            final String finalAnswer=answer;
            final String finalError=error;
            runOnUiThread(()->{
                if(isFinishing()||!dialog.isShowing())return;
                if(finalAnswer!=null){
                    try{
                        JSONObject userTurn=new JSONObject();userTurn.put("role","user");userTurn.put("content",question);history.add(userTurn);
                        JSONObject assistantTurn=new JSONObject();assistantTurn.put("role","assistant");assistantTurn.put("content",finalAnswer);history.add(assistantTurn);
                        while(history.size()>8)history.remove(0);
                    }catch(Exception ignored){}
                    addCatalogAiBubble(finalAnswer,false,messages,scroll);
                }else{
                    addCatalogAiBubble(finalError,true,messages,scroll);
                }
                send.setEnabled(true);
                send.setText("Enviar");
            });
        });
    }

    private JSONObject postCatalogAi(JSONObject payload)throws Exception{
        HttpURLConnection connection=(HttpURLConnection)new URL("https://mediachafa-beta-ai.nxmollpy.workers.dev/android-catalog-chat").openConnection();
        connection.setRequestMethod("POST");
        connection.setDoOutput(true);
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(70000);
        connection.setRequestProperty("Origin","https://mediachafa-transfer.pages.dev");
        connection.setRequestProperty("Content-Type","application/json; charset=utf-8");
        connection.setRequestProperty("Accept","application/json");
        try(OutputStream out=connection.getOutputStream()){
            out.write(payload.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }
        int code=connection.getResponseCode();
        InputStream stream=code>=200&&code<300?connection.getInputStream():connection.getErrorStream();
        ByteArrayOutputStream buffer=new ByteArrayOutputStream();
        if(stream!=null){
            byte[] bytes=new byte[4096];int length;
            while((length=stream.read(bytes))!=-1)buffer.write(bytes,0,length);
            stream.close();
        }
        connection.disconnect();
        JSONObject result=new JSONObject(buffer.toString("UTF-8"));
        if(code<200||code>=300)throw new Exception(result.optString("error","La IA no pudo responder (HTTP "+code+")."));
        return result;
    }

    private void addCatalogAiBubble(String value,boolean error,LinearLayout messages,ScrollView scroll){
        TextView bubble=text(value,13,error?0xffffc5c8:0xfffff0f2,false);
        bubble.setPadding(dp(12),dp(10),dp(12),dp(10));
        bubble.setBackground(bg(error?0xff4a252c:0xff4a1724,error?0xff9e4c58:0xffbd5269,13));
        bubble.setAutoLinkMask(android.text.util.Linkify.WEB_URLS);
        bubble.setLinkTextColor(0xffff9bad);
        bubble.setMovementMethod(android.text.method.LinkMovementMethod.getInstance());
        LinearLayout row=new LinearLayout(this);
        row.setGravity(Gravity.START);
        row.addView(bubble,new LinearLayout.LayoutParams(-2,-2));
        LinearLayout.LayoutParams rowLp=new LinearLayout.LayoutParams(-1,-2);
        rowLp.bottomMargin=dp(8);
        messages.addView(row,rowLp);
        scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));
    }

    private void showQrAppPicker(){
        if(allApps.isEmpty()){
            Toast.makeText(this,"Todavía no hay aplicaciones disponibles.",Toast.LENGTH_SHORT).show();
            loadCatalog();
            return;
        }
        List<AppItem> choices=new ArrayList<>(allApps);
        String[] names=new String[choices.size()];
        for(int i=0;i<choices.size();i++)names[i]=choices.get(i).name;
        new AlertDialog.Builder(this).setTitle("Elegí una aplicación")
            .setItems(names,(dialog,which)->{if(which>=0&&which<choices.size())showDownloadQr(choices.get(which));})
            .setNegativeButton("Cancelar",null).show();
    }

    private void showDownloadQr(AppItem app){
        String downloadUrl=app.downloadUrl!=null&&!app.downloadUrl.trim().isEmpty()?app.downloadUrl:STORAGE+Uri.encode(app.id)+"?kind=apk";
        try{
            Bitmap qrBitmap=createQrBitmap(downloadUrl,720);
            LinearLayout panel=new LinearLayout(this);
            panel.setOrientation(LinearLayout.VERTICAL);
            panel.setGravity(Gravity.CENTER_HORIZONTAL);
            panel.setPadding(dp(18),dp(18),dp(18),dp(14));
            panel.setBackground(bg(0xff0b2036,0xff52738f,16));
            TextView title=text("QR DE DESCARGA",11,0xfff1f6fb,true);
            title.setLetterSpacing(.12f);panel.addView(title);
            TextView appName=text(app.name,16,Color.WHITE,true);
            appName.setGravity(Gravity.CENTER);appName.setMaxLines(2);appName.setPadding(0,dp(8),0,dp(4));panel.addView(appName);
            TextView hint=text("Escaneá este código con la cámara del otro celular.",11,0xffafc5d9,false);
            hint.setGravity(Gravity.CENTER);panel.addView(hint);
            ImageView qrImage=new ImageView(this);
            qrImage.setImageBitmap(qrBitmap);qrImage.setScaleType(ImageView.ScaleType.FIT_CENTER);
            qrImage.setBackground(bg(Color.WHITE,0xffd8e4ee,12));qrImage.setPadding(dp(10),dp(10),dp(10),dp(10));
            LinearLayout.LayoutParams imageLp=new LinearLayout.LayoutParams(dp(264),dp(264));
            imageLp.topMargin=dp(14);imageLp.bottomMargin=dp(12);panel.addView(qrImage,imageLp);
            TextView footer=text("El enlace abre la descarga directa del APK.",10,0xffa5bdd2,false);
            footer.setGravity(Gravity.CENTER);panel.addView(footer);
            AlertDialog dialog=new AlertDialog.Builder(this).setView(panel).setPositiveButton("Cerrar",null)
                .setNeutralButton("Abrir descarga",(d,which)->{
                    try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(downloadUrl)));}
                    catch(Exception e){Toast.makeText(this,"No se pudo abrir el enlace de descarga.",Toast.LENGTH_LONG).show();}
                }).create();
            dialog.show();
        }catch(Exception e){Toast.makeText(this,"No se pudo crear el QR. "+e.getMessage(),Toast.LENGTH_LONG).show();}
    }

    private Bitmap createQrBitmap(String value,int size)throws WriterException{
        java.util.Map<EncodeHintType,Object> hints=new java.util.EnumMap<>(EncodeHintType.class);
        hints.put(EncodeHintType.MARGIN,2);hints.put(EncodeHintType.ERROR_CORRECTION,ErrorCorrectionLevel.M);
        com.google.zxing.common.BitMatrix matrix=new QRCodeWriter().encode(value,BarcodeFormat.QR_CODE,size,size,hints);
        Bitmap bitmap=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
        int[] pixels=new int[size*size];
        for(int y=0;y<size;y++)for(int x=0;x<size;x++)pixels[y*size+x]=matrix.get(x,y)?Color.BLACK:Color.WHITE;
        bitmap.setPixels(pixels,0,size,0,0,size,size);return bitmap;
    }

    private JSONArray request(String path)throws Exception{HttpURLConnection c=(HttpURLConnection)new URL(API+path).openConnection();c.setRequestMethod("GET");c.setConnectTimeout(15000);c.setReadTimeout(20000);c.setRequestProperty("apikey",KEY);c.setRequestProperty("Accept","application/json");c.setRequestProperty("Cache-Control","no-cache");c.setRequestProperty("Pragma","no-cache");int code=c.getResponseCode();InputStream in=code>=200&&code<300?c.getInputStream():c.getErrorStream();ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)out.write(b,0,n);in.close();c.disconnect();if(code<200||code>=300)throw new Exception("HTTP "+code+": "+out.toString("UTF-8"));return new JSONArray(out.toString("UTF-8"));}

    private void render(){if(cardsContainer==null)return;categoryRow.removeAllViews();addCategory("Todas","all");for(Category c:categories)addCategory(c.name,c.id);
        shownApps.clear();String q=search.getText().toString().trim().toLowerCase(Locale.ROOT);for(AppItem a:allApps){String cat=categoryName(a.categoryId);String hay=(a.name+" "+a.description+" "+cat).toLowerCase(Locale.ROOT);if((selectedCategory.equals("all")||selectedCategory.equals(a.categoryId))&&hay.contains(q))shownApps.add(a);}
        int pages=Math.max(1,(shownApps.size()+PAGE_SIZE-1)/PAGE_SIZE);page=Math.max(1,Math.min(page,pages));count.setText(shownApps.size()+" aplicaciones");cardsContainer.removeAllViews();
        int start=(page-1)*PAGE_SIZE,end=Math.min(shownApps.size(),start+PAGE_SIZE);for(int i=start;i<end;i+=4){LinearLayout row=new LinearLayout(this);row.setOrientation(LinearLayout.HORIZONTAL);for(int j=i;j<Math.min(i+4,end);j++){View card=createCard(shownApps.get(j));LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);lp.setMargins(dp(3),dp(4),dp(3),dp(7));row.addView(card,lp);}for(int j=Math.min(i+4,end);j<i+4;j++)row.addView(new View(this),new LinearLayout.LayoutParams(0,1,1));cardsContainer.addView(row);}
        if(shownApps.isEmpty()){TextView empty=text("No hay aplicaciones para mostrar.",13,0xffffd6d8,false);empty.setGravity(Gravity.CENTER);empty.setPadding(0,dp(32),0,dp(32));cardsContainer.addView(empty);}
        pageRow.removeAllViews();if(pages>1){Button prev=smallButton("‹ Anterior");prev.setTextSize(11);prev.setMinHeight(dp(42));prev.setMinimumHeight(dp(42));prev.setMinWidth(dp(112));prev.setEnabled(page>1);prev.setOnClickListener(v->{page--;render();});pageRow.addView(prev);TextView p=text("  "+page+" / "+pages+"  ",11,Color.WHITE,true);p.setGravity(Gravity.CENTER);pageRow.addView(p);Button next=smallButton("Siguiente ›");next.setTextSize(11);next.setMinHeight(dp(42));next.setMinimumHeight(dp(42));next.setMinWidth(dp(126));next.setEnabled(page<pages);next.setOnClickListener(v->{page++;render();});pageRow.addView(next);}
    }
    private void addCategory(String name,String id){TextView chip=text(name,10,Color.WHITE,true);chip.setGravity(Gravity.CENTER);chip.setPadding(dp(13),dp(9),dp(13),dp(9));chip.setBackground(bg(selectedCategory.equals(id)?0xff24577f:0xdd0b2036,selectedCategory.equals(id)?0xff79a8cc:0xff405b72,9));chip.setLetterSpacing(.015f);LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-2,dp(35));lp.rightMargin=dp(7);categoryRow.addView(chip,lp);chip.setOnClickListener(v->{selectedCategory=id;page=1;render();});}
    private boolean hasCategory(String id){for(Category c:categories)if(c.id.equals(id))return true;return false;}
    private String categoryName(String id){for(Category c:categories)if(c.id.equals(id))return c.name;return "Sin apartado";}
    private Button smallButton(String s){Button b=new Button(this);b.setText(s);b.setTextSize(10);b.setTextColor(0xfff4f7fb);b.setAllCaps(false);b.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));b.setMinHeight(0);b.setMinimumHeight(0);b.setPadding(dp(9),0,dp(9),0);b.setBackground(bg(0xff245b83,0xff5b8eb2,9));return b;}
    private View createCard(AppItem a){
        LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(dp(5),dp(10),dp(5),dp(10));card.setBackground(bg(0xe80b2034,0xff54738d,13));card.setElevation(dp(2));
        int screenDp=(int)(getResources().getDisplayMetrics().widthPixels/getResources().getDisplayMetrics().density);
        int iconSize=Math.min(dp(76),Math.max(dp(62),dp((screenDp-20)/4-8)));
        ImageView icon=new ImageView(this);icon.setScaleType(ImageView.ScaleType.CENTER_CROP);
        icon.setBackground(bg(0xff10283d,0xff8aa9c2,10));icon.setElevation(dp(1));
        icon.setClipToOutline(true);
        LinearLayout.LayoutParams ip=new LinearLayout.LayoutParams(iconSize,iconSize);ip.bottomMargin=dp(8);card.addView(icon,ip);loadImage(a.id,"icon",icon);
        TextView name=text(a.name,11,0xfff5f7fa,true);name.setGravity(Gravity.CENTER);name.setMaxLines(3);name.setMinHeight(dp(42));name.setPadding(dp(1),0,dp(1),0);card.addView(name,new LinearLayout.LayoutParams(-1,-2));
        TextView cat=text(categoryName(a.categoryId),9,0xffaebfd0,false);cat.setGravity(Gravity.CENTER);cat.setSingleLine(true);cat.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams catLp=new LinearLayout.LayoutParams(-1,dp(20));catLp.topMargin=dp(3);card.addView(cat,catLp);
        boolean installed=isInstalled(a);boolean known=!packageNameFor(a).isEmpty();TextView state=text(installed?"INSTALADA":(known?"NO INSTALADA":"SIN VERIFICAR"),8,installed?0xff73f0a8:(known?0xffff8294:0xffffcc83),true);
        state.setGravity(Gravity.CENTER);state.setPadding(0,dp(5),0,dp(5));state.setBackground(bg(installed?0xff163d32:0xff402a31,installed?0xff477b68:0xff8b5b64,7));
        LinearLayout.LayoutParams st=new LinearLayout.LayoutParams(-1,dp(25));st.topMargin=dp(4);card.addView(state,st);
        LinearLayout actions=new LinearLayout(this);actions.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams ap=new LinearLayout.LayoutParams(-1,dp(35));ap.topMargin=dp(8);card.addView(actions,ap);
        Button install=smallButton(installed?"Actualizar":"Instalar");install.setTextSize(9);install.setPadding(dp(1),0,dp(1),0);install.setBackground(bg(0xff2c658c,0xff6796b5,8));actions.addView(install,new LinearLayout.LayoutParams(0,-1,1));
        Button info=smallButton("Info");info.setTextSize(9);info.setPadding(dp(1),0,dp(1),0);info.setBackground(bg(0xff142b40,0xff52718b,8));
        LinearLayout.LayoutParams inf=new LinearLayout.LayoutParams(0,-1,1);inf.leftMargin=dp(4);actions.addView(info,inf);
        ProgressBar progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setMax(100);progress.setProgress(0);
        LinearLayout.LayoutParams pp=new LinearLayout.LayoutParams(-1,dp(5));pp.topMargin=dp(7);card.addView(progress,pp);progress.setVisibility(View.GONE);
        install.setOnClickListener(v->startDownload(a,install,progress));info.setOnClickListener(v->showInfo(a));
        icon.setOnClickListener(v->{long now=System.currentTimeMillis();Object old=icon.getTag();long last=old instanceof Long?(Long)old:0;if(now-last<360)showPhoto(a);icon.setTag(now);});
        return card;
    }
    private String downloadSource(AppItem app){
        String url=app.downloadUrl!=null&&!app.downloadUrl.trim().isEmpty()
            ?app.downloadUrl.trim():STORAGE+app.id+"?kind=apk";
        return url+"|"+app.size;
    }
    private String packageNameFor(AppItem app){
        String source=downloadSource(app);
        String detected=prefs.getString("pkgactual."+app.id,"");
        String detectedSource=prefs.getString("pkgsrc."+app.id,"");
        if(!detected.trim().isEmpty()&&source.equals(detectedSource))return detected.trim();
        return app.packageName==null?"":app.packageName.trim();
    }
    private boolean isInstalled(AppItem app){
        String packageName=packageNameFor(app);
        return !packageName.isEmpty()
            &&installedPackages.contains(packageName.toLowerCase(Locale.ROOT));
    }
    private void refreshInstalledApps(){
        if(isFinishing())return;
        if(installedScanRunning){installedRescanRequested=true;return;}
        installedScanRunning=true;
        final List<AppItem> catalogSnapshot=new ArrayList<>(allApps);
        io.execute(()->{
            java.util.Set<String> found=new java.util.HashSet<>();
            android.content.pm.PackageManager pm=getPackageManager();
            try{
                for(android.content.pm.PackageInfo info:pm.getInstalledPackages(0)){
                    if(info.packageName!=null)found.add(info.packageName.toLowerCase(Locale.ROOT));
                }
            }catch(Exception ignored){}
            for(AppItem app:catalogSnapshot){
                String packageName=packageNameFor(app);
                if(packageName.isEmpty())continue;
                try{
                    pm.getPackageInfo(packageName,0);
                    found.add(packageName.toLowerCase(Locale.ROOT));
                }catch(Exception ignored){}
            }
            installedPackages=java.util.Collections.unmodifiableSet(found);
            runOnUiThread(()->{
                installedScanRunning=false;
                if(!isFinishing()){
                    render();
                    if(installedRescanRequested){
                        installedRescanRequested=false;
                        refreshInstalledApps();
                    }
                }
            });
        });
    }
    private String normalize(String value){
        return value==null?"":value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]","");
    }
    private void openGithubProfile(){
        try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/knmollpy")));}
        catch(Exception e){Toast.makeText(this,"No se pudo abrir GitHub",Toast.LENGTH_SHORT).show();}
    }

    private void showAppReportDialog(){
        LinearLayout form=new LinearLayout(this);form.setOrientation(LinearLayout.VERTICAL);form.setPadding(dp(18),dp(8),dp(18),dp(4));
        form.setBackgroundColor(0xff071a38);
        TextView help=text("Avisá si falta una actualización o si una app no te deja usarla. El mensaje llega al buzón privado de MediaChafa.",11,0xffb6cbed,false);
        help.setPadding(0,0,0,dp(10));form.addView(help);
        TextView appLabel=text("Aplicación",11,0xffe3efff,true);form.addView(appLabel);
        AutoCompleteTextView appName=new AutoCompleteTextView(this);appName.setSingleLine(true);appName.setTextSize(13);appName.setHint("Nombre de la aplicación");appName.setHintTextColor(0xff87a8d2);appName.setTextColor(Color.WHITE);appName.setPadding(dp(12),0,dp(12),0);appName.setBackground(bg(0xff0b2448,0xff416d9f,10));
        List<String> names=new ArrayList<>();for(AppItem item:allApps)names.add(item.name);
        appName.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_dropdown_item_1line,names));
        form.addView(appName,new LinearLayout.LayoutParams(-1,dp(44)));
        TextView typeLabel=text("Motivo",11,0xffe3efff,true);LinearLayout.LayoutParams tlp=new LinearLayout.LayoutParams(-1,-2);tlp.topMargin=dp(10);form.addView(typeLabel,tlp);
        Spinner type=new Spinner(this);String[] labels={"Falta una actualización","No funciona / no me deja usarla","Otro problema"};
        ArrayAdapter<String> typeAdapter=new ArrayAdapter<>(this,android.R.layout.simple_spinner_item,labels);typeAdapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);type.setAdapter(typeAdapter);
        type.setBackground(bg(0xff0b2448,0xff416d9f,10));form.addView(type,new LinearLayout.LayoutParams(-1,dp(44)));
        TextView messageLabel=text("Mensaje",11,0xffe3efff,true);LinearLayout.LayoutParams mlp=new LinearLayout.LayoutParams(-1,-2);mlp.topMargin=dp(10);form.addView(messageLabel,mlp);
        EditText message=new EditText(this);message.setTextSize(13);message.setTextColor(Color.WHITE);message.setHintTextColor(0xff87a8d2);message.setHint("Contá qué pasa o qué error aparece…");message.setGravity(Gravity.TOP|Gravity.START);message.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_MULTI_LINE|InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);message.setMinLines(4);message.setMaxLines(6);message.setPadding(dp(12),dp(10),dp(12),dp(10));message.setBackground(bg(0xff0b2448,0xff416d9f,10));form.addView(message,new LinearLayout.LayoutParams(-1,dp(112)));

        AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Enviar mensaje a MediaChafa").setView(form).setNegativeButton("Cancelar",null).setPositiveButton("Enviar",null).create();
        dialog.setOnShowListener(v->dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button->{
            String app=appName.getText().toString().trim(),details=message.getText().toString().trim();
            if(app.isEmpty()){appName.setError("Escribí qué aplicación es");return;}
            if(details.length()<3){message.setError("Contá un poco más del problema");return;}
            String[] values={"missing_update","not_working","other"};
            Button send=dialog.getButton(AlertDialog.BUTTON_POSITIVE);send.setEnabled(false);send.setText("Enviando…");
            postAppReport(app,values[Math.max(0,Math.min(type.getSelectedItemPosition(),2))],details,dialog,send);
        }));
        dialog.show();
        dialog.getWindow().setBackgroundDrawableResource(android.R.color.transparent);
        dialog.getWindow().setLayout((int)(getResources().getDisplayMetrics().widthPixels*.94f),-2);
    }

    private void postAppReport(String appName,String reportType,String message,AlertDialog dialog,Button sendButton){
        io.execute(()->{
            HttpURLConnection connection=null;
            try{
                JSONObject payload=new JSONObject();payload.put("app_name",appName);payload.put("report_type",reportType);payload.put("message",message);payload.put("app_version","");payload.put("client_platform","Android / TV Box");
                connection=(HttpURLConnection)new URL(API+"android_app_reports").openConnection();
                connection.setRequestMethod("POST");connection.setDoOutput(true);connection.setConnectTimeout(15000);connection.setReadTimeout(20000);
                connection.setRequestProperty("apikey",KEY);connection.setRequestProperty("Content-Type","application/json");connection.setRequestProperty("Accept","application/json");connection.setRequestProperty("Prefer","return=minimal");
                try(OutputStream out=connection.getOutputStream()){out.write(payload.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));}
                int code=connection.getResponseCode();
                InputStream stream=code>=200&&code<300?connection.getInputStream():connection.getErrorStream();
                ByteArrayOutputStream buffer=new ByteArrayOutputStream();
                if(stream!=null){byte[] bytes=new byte[4096];int length;while((length=stream.read(bytes))!=-1)buffer.write(bytes,0,length);stream.close();}
                if(code<200||code>=300)throw new Exception("HTTP "+code+": "+buffer.toString("UTF-8"));
                runOnUiThread(()->{if(!isFinishing()){dialog.dismiss();Toast.makeText(this,"Mensaje enviado. Gracias por avisar.",Toast.LENGTH_LONG).show();}});
            }catch(Exception error){
                String reason=error.getMessage()==null?"Error de conexión":error.getMessage();
                runOnUiThread(()->{if(!isFinishing()&&dialog.isShowing()){sendButton.setEnabled(true);sendButton.setText("Reintentar");Toast.makeText(this,"No se pudo enviar el mensaje: "+reason,Toast.LENGTH_LONG).show();}});
            }finally{if(connection!=null)connection.disconnect();}
        });
    }

    private void showInfo(AppItem a){String details=(a.description==null||a.description.trim().isEmpty()?"Todavía no hay una descripción.":a.description)+"\n\nApartado: "+categoryName(a.categoryId)+"\nTamaño: "+(a.size/1024/1024>0?(a.size/1024/1024)+" MB":Math.max(1,a.size/1024)+" KB");new AlertDialog.Builder(this).setTitle(a.name).setMessage(details).setPositiveButton("Cerrar",null).show();}
    private void showPhoto(AppItem a){
        Dialog dialog=new Dialog(this);
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(8),dp(8),dp(8),dp(8));box.setBackgroundColor(Color.rgb(2,9,25));
        LinearLayout top=new LinearLayout(this);top.setGravity(Gravity.RIGHT|Gravity.CENTER_VERTICAL);
        Button close=smallButton("×");close.setTextSize(24);top.addView(close,new LinearLayout.LayoutParams(dp(48),dp(48)));box.addView(top);
        ZoomImageView img=new ZoomImageView();
        box.addView(img,new LinearLayout.LayoutParams(-1,0,1));loadImage(a.id,"icon",img);
        dialog.setContentView(box);close.setOnClickListener(v->dialog.dismiss());
        dialog.show();Window w=dialog.getWindow();if(w!=null){w.setBackgroundDrawableResource(android.R.color.black);w.setLayout(-1,-1);}
    }
    private class ZoomImageView extends ImageView {
        private final Matrix matrix=new Matrix();
        private float lastX,lastY;
        private boolean dragging=false;
        private final ScaleGestureDetector detector;
        private float scale=1f;
        ZoomImageView(){super(MainActivity.this);setScaleType(ScaleType.MATRIX);detector=new ScaleGestureDetector(MainActivity.this,new ScaleGestureDetector.SimpleOnScaleGestureListener(){
            @Override public boolean onScale(ScaleGestureDetector d){float factor=d.getScaleFactor();float next=Math.max(1f,Math.min(6f,scale*factor));factor=next/scale;scale=next;matrix.postScale(factor,factor,d.getFocusX(),d.getFocusY());setImageMatrix(matrix);return true;}
        });}
        @Override public boolean onTouchEvent(MotionEvent e){
            detector.onTouchEvent(e);
            switch(e.getActionMasked()){
                case MotionEvent.ACTION_DOWN:lastX=e.getX();lastY=e.getY();dragging=true;return true;
                case MotionEvent.ACTION_MOVE:
                    if(dragging&&!detector.isInProgress()&&scale>1f){matrix.postTranslate(e.getX()-lastX,e.getY()-lastY);setImageMatrix(matrix);}
                    lastX=e.getX();lastY=e.getY();return true;
                case MotionEvent.ACTION_UP:case MotionEvent.ACTION_CANCEL:dragging=false;return true;
            }
            return true;
        }
        @Override public void setImageBitmap(android.graphics.Bitmap bitmap){super.setImageBitmap(bitmap);post(this::fitImage);}
        @Override protected void onSizeChanged(int w,int h,int oldw,int oldh){super.onSizeChanged(w,h,oldw,oldh);post(this::fitImage);}
        private void fitImage(){if(getDrawable()!=null&&getWidth()>0&&getHeight()>0){float sx=(float)getWidth()/getDrawable().getIntrinsicWidth(),sy=(float)getHeight()/getDrawable().getIntrinsicHeight();float fit=Math.min(sx,sy);matrix.setScale(fit,fit);matrix.postTranslate((getWidth()-getDrawable().getIntrinsicWidth()*fit)/2f,(getHeight()-getDrawable().getIntrinsicHeight()*fit)/2f);setImageMatrix(matrix);scale=1f;}}
    }
    private void loadImage(String id,String kind,ImageView view){BitmapCache cached=imageCache.get(id);if(cached!=null&&cached.bitmap!=null){view.setImageBitmap(cached.bitmap);return;}io.execute(()->{try{android.graphics.Bitmap bmp=android.graphics.BitmapFactory.decodeStream(new URL(STORAGE+URLEncoder.encode(id,"UTF-8")+"?kind="+kind).openStream());if(bmp!=null){BitmapCache c=new BitmapCache();c.bitmap=bmp;imageCache.put(id,c);runOnUiThread(()->view.setImageBitmap(bmp));}}catch(Exception ignored){}});}
    private void startDownload(AppItem app,Button button,ProgressBar progress){
        String downloadUrl=app.downloadUrl!=null&&!app.downloadUrl.trim().isEmpty()
            ?app.downloadUrl.trim():STORAGE+app.id+"?kind=apk";
        String lowerUrl=downloadUrl.toLowerCase(Locale.ROOT);
        boolean archive=lowerUrl.matches(".*\\.(zip|7z|rar|tar|gz)(?:[?#].*)?$");
        String source=downloadSource(app);
        long old=prefs.getLong("dl."+app.id,-1);
        String oldSource=prefs.getString("dl-src."+app.id,"");
        if(old>0&&source.equals(oldSource)){
            DownloadManager.Query query=new DownloadManager.Query().setFilterById(old);
            android.database.Cursor cursor=dm.query(query);
            boolean ready=false;
            if(cursor!=null){
                try{
                    if(cursor.moveToFirst()){
                        int status=cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                        ready=status==DownloadManager.STATUS_SUCCESSFUL;
                        if(status==DownloadManager.STATUS_FAILED){
                            prefs.edit().remove("dl."+app.id).remove("dl-src."+app.id).apply();
                        }
                    }
                }catch(Exception ignored){}
                finally{cursor.close();}
            }
            if(ready){
                if(archive){
                    button.setText("Descargado");
                    Toast.makeText(this,"Archivo descargado. Está en la carpeta Descargas.",Toast.LENGTH_LONG).show();
                }else{
                    openDownloadedApk(app,old,button);
                }
                return;
            }
        }else if(old>0){
            prefs.edit().remove("dl."+app.id).remove("dl-src."+app.id).apply();
        }
        try{
            Uri uri=Uri.parse(downloadUrl);
            if(!"https".equalsIgnoreCase(uri.getScheme()))
                throw new IllegalArgumentException("El enlace debe usar HTTPS");
            DownloadManager.Request request=new DownloadManager.Request(uri);
            request.setTitle("Descargando "+app.name);
            request.setDescription("knmollpy · Catálogo de aplicaciones");
            String path=uri.getPath()==null?"":uri.getPath();
            String extension=path.contains(".")?path.substring(path.lastIndexOf(".")).toLowerCase(Locale.ROOT):".apk";
            if(!extension.matches("\\.(apk|zip|7z|rar|tar|gz)$"))extension=".apk";
            request.setMimeType(extension.equals(".apk")
                ?"application/vnd.android.package-archive":"application/octet-stream");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setAllowedOverMetered(true);
            String file="knmollpy_"+app.name.replaceAll("[^A-Za-z0-9._-]","_")+extension;
            if(Build.VERSION.SDK_INT>=29)
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,file);
            else
                request.setDestinationInExternalFilesDir(this,Environment.DIRECTORY_DOWNLOADS,file);
            long id=dm.enqueue(request);
            prefs.edit().putLong("dl."+app.id,id).putString("dl-src."+app.id,source).apply();
            button.setText("0%");
            progress.setProgress(0);
            progress.setVisibility(View.VISIBLE);
            pollDownload(id,app,button,progress,archive);
        }catch(Exception error){
            Toast.makeText(this,"No se pudo iniciar la descarga. Revisá el enlace.",Toast.LENGTH_LONG).show();
        }
    }
    private void pollDownload(long id,AppItem app,Button button,ProgressBar progress,boolean archive){
        handler.post(new Runnable(){
            public void run(){
                DownloadManager.Query query=new DownloadManager.Query().setFilterById(id);
                android.database.Cursor cursor=dm.query(query);
                if(cursor==null){
                    handler.postDelayed(this,1000);
                    return;
                }
                try{
                    if(!cursor.moveToFirst())return;
                    int status=cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    long downloaded=cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                    long total=cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                    if(status==DownloadManager.STATUS_SUCCESSFUL){
                        progress.setProgress(100);
                        if(archive){
                            button.setText("Descargado");
                            Toast.makeText(MainActivity.this,"Archivo descargado. Está en la carpeta Descargas.",Toast.LENGTH_LONG).show();
                        }else{
                            openDownloadedApk(app,id,button);
                        }
                        return;
                    }
                    if(status==DownloadManager.STATUS_FAILED){
                        prefs.edit().remove("dl."+app.id).remove("dl-src."+app.id).apply();
                        button.setText("Reintentar");
                        int reason=cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                        Toast.makeText(MainActivity.this,"Falló la descarga (código "+reason+"). Revisá el enlace e intentá otra vez.",Toast.LENGTH_LONG).show();
                        return;
                    }
                    int percent=total>0?(int)(downloaded*100/total):0;
                    progress.setVisibility(View.VISIBLE);
                    progress.setProgress(percent);
                    button.setText(percent+"%");
                    handler.postDelayed(this,650);
                }finally{
                    cursor.close();
                }
            }
        });
    }
    private String readPackageNameFromDownload(long id){
        DownloadManager.Query query=new DownloadManager.Query().setFilterById(id);
        android.database.Cursor cursor=dm.query(query);
        String localPath=null;
        if(cursor!=null){
            try{
                if(cursor.moveToFirst()){
                    int column=cursor.getColumnIndex(DownloadManager.COLUMN_LOCAL_FILENAME);
                    if(column>=0)localPath=cursor.getString(column);
                }
            }catch(Exception ignored){}
            finally{cursor.close();}
        }
        if(localPath!=null&&!localPath.trim().isEmpty()){
            try{
                android.content.pm.PackageInfo info=getPackageManager().getPackageArchiveInfo(localPath,0);
                if(info!=null&&info.packageName!=null&&!info.packageName.trim().isEmpty())return info.packageName;
            }catch(Exception ignored){}
        }
        Uri uri=dm.getUriForDownloadedFile(id);
        if(uri==null)return null;
        File temporary=null;
        try(InputStream input=getContentResolver().openInputStream(uri)){
            if(input==null)return null;
            temporary=File.createTempFile("knmollpy-package-",".apk",getCacheDir());
            try(OutputStream output=new FileOutputStream(temporary)){
                byte[] buffer=new byte[16384];
                int length;
                while((length=input.read(buffer))!=-1)output.write(buffer,0,length);
                output.flush();
            }
            android.content.pm.PackageInfo info=getPackageManager().getPackageArchiveInfo(temporary.getAbsolutePath(),0);
            return info==null||info.packageName==null?"":info.packageName;
        }catch(Exception ignored){
            return null;
        }finally{
            if(temporary!=null)temporary.delete();
        }
    }
    private void openDownloadedApk(AppItem app,long id,Button button){
        button.setEnabled(false);
        button.setText("Verificando…");
        io.execute(()->{
            String detectedPackage=readPackageNameFromDownload(id);
            runOnUiThread(()->{
                if(isFinishing())return;
                button.setEnabled(true);
                if(detectedPackage!=null&&detectedPackage.trim().isEmpty()){
                    prefs.edit().remove("dl."+app.id).remove("dl-src."+app.id).apply();
                    button.setText("Reintentar");
                    Toast.makeText(this,"El archivo descargado no es un APK válido o está incompleto. No se abrió el instalador.",Toast.LENGTH_LONG).show();
                    return;
                }
                if(detectedPackage!=null){
                    prefs.edit()
                        .putString("pkgactual."+app.id,detectedPackage)
                        .putString("pkgsrc."+app.id,downloadSource(app))
                        .apply();
                    refreshInstalledApps();
                }else{
                    Toast.makeText(this,"No se pudo leer el identificador del APK; Android comprobará el archivo al instalarlo.",Toast.LENGTH_LONG).show();
                }
                openInstaller(id);
            });
        });
    }
    private void openInstaller(long id){try{Uri uri=dm.getUriForDownloadedFile(id);if(uri==null)return;if(Build.VERSION.SDK_INT>=26&&!getPackageManager().canRequestPackageInstalls()){startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())));Toast.makeText(this,"Permití instalar aplicaciones y volvé a tocar Instalar",Toast.LENGTH_LONG).show();return;}Intent i=new Intent(Intent.ACTION_VIEW);i.setDataAndType(uri,"application/vnd.android.package-archive");i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivity(i);}catch(Exception e){Toast.makeText(this,"No se pudo abrir el instalador de Android",Toast.LENGTH_LONG).show();}}
    private final Runnable refreshLoop=new Runnable(){public void run(){loadCatalog();handler.postDelayed(this,12000);}};
    private final Runnable installedLoop=new Runnable(){public void run(){refreshInstalledApps();handler.postDelayed(this,30000);}};
    @Override protected void onResume(){super.onResume();if(cardsContainer!=null)refreshInstalledApps();}
    @Override public void onDestroy(){handler.removeCallbacksAndMessages(null);io.shutdownNow();super.onDestroy();}
}