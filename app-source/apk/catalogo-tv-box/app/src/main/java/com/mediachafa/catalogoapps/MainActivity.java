package com.mediachafa.catalogoapps;

import android.app.Activity;
import android.app.DownloadManager;
import android.animation.ObjectAnimator;
import android.view.animation.LinearInterpolator;
import android.app.AlertDialog;
import android.app.Dialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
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

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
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
    private FrameLayout bulletinViewport;
    private TextView bulletinText;
    private ObjectAnimator bulletinAnimator;
    private String lastBulletinMessage;
    private EditText search;
    private TextView count, live;
    private String selectedCategory="all";
    private int page=1;
    private DownloadManager dm;
    private boolean loading=false;
    private volatile java.util.Set<String> installedLabels=java.util.Collections.emptySet();
    private volatile boolean installedScanRunning=false;
    private volatile boolean installedRescanRequested=false;

    static class AppItem { String id,name,description,categoryId,packageName; long size; }
    static class Category { String id,name; }
    static class BitmapCache { android.graphics.Bitmap bitmap; }

    @Override public void onCreate(Bundle state){super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(5,18,48)); getWindow().setNavigationBarColor(Color.rgb(2,8,24));
        prefs=getSharedPreferences("knmollpy_downloads",MODE_PRIVATE); dm=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);
        buildUi(); refreshInstalledApps(); loadCatalog(); refreshBulletin(); handler.postDelayed(refreshLoop,12000); handler.postDelayed(installedLoop,30000); handler.postDelayed(bulletinRefreshLoop,60000);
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
        search=new EditText(this);search.setSingleLine(true);search.setTextSize(13);search.setHint("Buscar una aplicación…");search.setHintTextColor(0xff8aa9d1);search.setTextColor(Color.WHITE);search.setPadding(dp(14),0,dp(14),0);search.setBackground(bg(0xe60b2036,0xff4d6f8c,11));search.setElevation(dp(1));root.addView(search,new LinearLayout.LayoutParams(-1,dp(46)));
        search.addTextChangedListener(new android.text.TextWatcher(){public void beforeTextChanged(CharSequence s,int st,int c,int a){}public void onTextChanged(CharSequence s,int st,int before,int count){page=1;render();}public void afterTextChanged(android.text.Editable e){}});
        HorizontalScrollView catsScroll=new HorizontalScrollView(this);catsScroll.setHorizontalScrollBarEnabled(false);categoryRow=new LinearLayout(this);categoryRow.setOrientation(LinearLayout.HORIZONTAL);categoryRow.setPadding(0,dp(12),0,dp(12));catsScroll.addView(categoryRow);root.addView(catsScroll);
        count=text("Cargando catálogo…",10,0xffb6d2f4,false);LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-1,-2);cp.bottomMargin=dp(10);root.addView(count,cp);
        cardsContainer=new LinearLayout(this);cardsContainer.setOrientation(LinearLayout.VERTICAL);root.addView(cardsContainer);
        pageRow=new LinearLayout(this);pageRow.setGravity(Gravity.CENTER);pageRow.setPadding(0,dp(16),0,0);root.addView(pageRow);

        LinearLayout bulletin=new LinearLayout(this);
        bulletin.setOrientation(LinearLayout.VERTICAL);
        bulletin.setPadding(dp(12),dp(10),dp(12),dp(12));
        bulletin.setBackground(bg(0xe6091b32,0xff52738f,15));
        bulletin.setElevation(dp(3));
        LinearLayout.LayoutParams bulletinLp=new LinearLayout.LayoutParams(-1,dp(205));
        bulletinLp.topMargin=dp(44);
        root.addView(bulletin,bulletinLp);
        LinearLayout bulletinHead=new LinearLayout(this);
        bulletinHead.setGravity(Gravity.CENTER_VERTICAL);
        TextView bulletinTitle=text("NOVEDADES",10,0xfff0f6fc,true);
        bulletinTitle.setLetterSpacing(.12f);
        bulletinHead.addView(bulletinTitle,new LinearLayout.LayoutParams(0,dp(26),1));
        TextView bulletinHint=text("ACTUALIZACIONES",8,0xff83a9c7,true);
        bulletinHint.setLetterSpacing(.07f);
        bulletinHead.addView(bulletinHint);
        bulletin.addView(bulletinHead);
        bulletinViewport=new FrameLayout(this);
        bulletinViewport.setClipChildren(true);
        bulletinViewport.setClipToPadding(true);
        bulletinViewport.setPadding(dp(10),dp(8),dp(10),dp(8));
        bulletinViewport.setBackground(bg(0x8c06152a,0xff355875,10));
        LinearLayout.LayoutParams viewportLp=new LinearLayout.LayoutParams(-1,0,1);
        viewportLp.topMargin=dp(5);
        bulletin.addView(bulletinViewport,viewportLp);
        bulletinText=text("Cargando novedades…",13,0xffe0ebf5,false);
        bulletinText.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
        bulletinText.setLineSpacing(dp(7),1f);
        bulletinText.setPadding(dp(4),0,dp(4),0);
        bulletinViewport.addView(bulletinText,new FrameLayout.LayoutParams(-1,-2,Gravity.TOP));
    }

    private void loadCatalog(){if(loading)return;loading=true;live.setText("● Sincronizando");io.execute(()->{try{
        JSONArray appJson=request("android_apps?select=id,name,apk_size_bytes,description,category_id,package_name,created_at&order=created_at.desc");
        JSONArray catJson=request("android_app_categories?select=id,name,sort_order&order=sort_order.asc,name.asc");
        List<AppItem> newApps=new ArrayList<>();for(int i=0;i<appJson.length();i++){JSONObject o=appJson.getJSONObject(i);AppItem a=new AppItem();a.id=o.optString("id");a.name=o.optString("name");a.description=o.optString("description");a.categoryId=o.optString("category_id");a.packageName=o.optString("package_name");a.size=o.optLong("apk_size_bytes");newApps.add(a);}
        List<Category> newCats=new ArrayList<>();for(int i=0;i<catJson.length();i++){JSONObject o=catJson.getJSONObject(i);Category c=new Category();c.id=o.optString("id");c.name=o.optString("name");newCats.add(c);}
        runOnUiThread(()->{allApps.clear();allApps.addAll(newApps);categories.clear();categories.addAll(newCats);if(!"all".equals(selectedCategory)&&!hasCategory(selectedCategory))selectedCategory="all";live.setText("● En vivo");loading=false;render();refreshInstalledApps();});
    }catch(Exception e){runOnUiThread(()->{loading=false;live.setText("● Sin conexión");count.setText("No se pudo cargar el catálogo · tocá para reintentar");count.setOnClickListener(v->loadCatalog());});}});}
    private void refreshBulletin(){
        io.execute(()->{
            try{
                JSONArray rows=request("android_bulletin?select=message&id=eq.1");
                String message=rows.length()>0?rows.getJSONObject(0).optString("message",""):"";
                runOnUiThread(()->{if(!isFinishing())showBulletin(message);});
            }catch(Exception error){
                runOnUiThread(()->{
                    if(!isFinishing()&&bulletinText!=null&&lastBulletinMessage==null){
                        bulletinText.setText("No se pudieron cargar las novedades. Reintentando…");
                        bulletinText.setGravity(Gravity.CENTER);
                        bulletinText.setVisibility(View.VISIBLE);
                    }
                });
            }
        });
    }
    private void showBulletin(String message){
        if(bulletinText==null||bulletinViewport==null)return;
        String clean=message==null?"":message.trim();
        if(clean.equals(lastBulletinMessage)){
            // Never leave the ticker invisible: show the saved text even if animation setup retries.
            if(!clean.isEmpty()&&(bulletinAnimator==null||!bulletinAnimator.isRunning())){
                bulletinText.setVisibility(View.VISIBLE);
                bulletinText.setTranslationY(0);
                startBulletinAnimation();
            }
            return;
        }
        lastBulletinMessage=clean;
        if(bulletinAnimator!=null){bulletinAnimator.cancel();bulletinAnimator=null;}
        bulletinText.setVisibility(View.VISIBLE);
        bulletinText.setAlpha(1f);
        bulletinText.setTranslationY(0);
        if(clean.isEmpty()){
            bulletinText.setText("Todavía no hay novedades.\\nVolvé pronto para ver las próximas actualizaciones.");
            bulletinText.setGravity(Gravity.CENTER);
            return;
        }
        String[] lines=clean.split("\\r?\\n");
        StringBuilder formatted=new StringBuilder();
        for(String line:lines){
            String item=line.trim();
            if(item.isEmpty())continue;
            if(formatted.length()>0)formatted.append("\\n\\n");
            formatted.append("•  ").append(item);
        }
        bulletinText.setText(formatted.toString());
        bulletinText.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
        // The message is already visible here. Animation is an enhancement, not a visibility gate.
        startBulletinAnimation();
    }
    private void startBulletinAnimation(){
        if(bulletinViewport==null||bulletinText==null||isFinishing())return;
        bulletinText.setVisibility(View.VISIBLE);
        if(bulletinViewport.getWidth()<=0||bulletinViewport.getHeight()<=0){
            bulletinText.setTranslationY(0);
            bulletinViewport.postDelayed(this::startBulletinAnimation,200);
            return;
        }
        int availableWidth=Math.max(1,bulletinViewport.getWidth()-bulletinViewport.getPaddingLeft()-bulletinViewport.getPaddingRight());
        bulletinText.measure(
            View.MeasureSpec.makeMeasureSpec(availableWidth,View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(0,View.MeasureSpec.UNSPECIFIED)
        );
        int contentHeight=Math.max(dp(32),bulletinText.getMeasuredHeight());
        if(contentHeight<=0){
            bulletinText.setTranslationY(0);
            bulletinViewport.postDelayed(this::startBulletinAnimation,200);
            return;
        }
        FrameLayout.LayoutParams textLp=new FrameLayout.LayoutParams(-1,contentHeight,Gravity.TOP|Gravity.START);
        bulletinText.setLayoutParams(textLp);
        bulletinText.requestLayout();
        final int measuredContentHeight=contentHeight;
        // Start only after the parent has applied the new LayoutParams. Use measured height
        // as a fallback; getHeight() can still be zero during the first layout pass.
        bulletinViewport.postDelayed(()->{
            if(bulletinViewport==null||bulletinText==null||isFinishing())return;
            int actualHeight=bulletinText.getHeight()>0?bulletinText.getHeight():measuredContentHeight;
            if(actualHeight<=0){
                bulletinText.setTranslationY(0);
                bulletinViewport.postDelayed(this::startBulletinAnimation,200);
                return;
            }
            if(bulletinAnimator!=null){bulletinAnimator.cancel();bulletinAnimator=null;}
            float from=bulletinViewport.getHeight()-bulletinViewport.getPaddingTop();
            float to=-actualHeight;
            bulletinText.setTranslationY(from);
            bulletinText.setVisibility(View.VISIBLE);
            int lineCount=Math.max(1,bulletinText.getLineCount());
            long duration=Math.max(42000L,lineCount*20000L);
            bulletinAnimator=ObjectAnimator.ofFloat(bulletinText,View.TRANSLATION_Y,from,to);
            bulletinAnimator.setDuration(duration);
            bulletinAnimator.setInterpolator(new LinearInterpolator());
            bulletinAnimator.setRepeatCount(ObjectAnimator.INFINITE);
            bulletinAnimator.setRepeatMode(ObjectAnimator.RESTART);
            bulletinAnimator.start();
        },80);
    }
    private final Runnable bulletinRefreshLoop=new Runnable(){public void run(){refreshBulletin();handler.postDelayed(this,60000);}};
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
        boolean installed=isInstalled(a);TextView state=text(installed?"INSTALADA":"NO INSTALADA",8,installed?0xff73f0a8:0xffff8294,true);
        state.setGravity(Gravity.CENTER);state.setPadding(0,dp(5),0,dp(5));state.setBackground(bg(installed?0xff163d32:0xff402a31,installed?0xff477b68:0xff8b5b64,7));
        LinearLayout.LayoutParams st=new LinearLayout.LayoutParams(-1,dp(25));st.topMargin=dp(4);card.addView(state,st);
        LinearLayout actions=new LinearLayout(this);actions.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams ap=new LinearLayout.LayoutParams(-1,dp(35));ap.topMargin=dp(8);card.addView(actions,ap);
        Button install=smallButton("Instalar");install.setTextSize(9);install.setPadding(dp(1),0,dp(1),0);install.setBackground(bg(0xff2c658c,0xff6796b5,8));actions.addView(install,new LinearLayout.LayoutParams(0,-1,1));
        Button info=smallButton("Info");info.setTextSize(9);info.setPadding(dp(1),0,dp(1),0);info.setBackground(bg(0xff142b40,0xff52718b,8));
        LinearLayout.LayoutParams inf=new LinearLayout.LayoutParams(0,-1,1);inf.leftMargin=dp(4);actions.addView(info,inf);
        ProgressBar progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setMax(100);progress.setProgress(0);
        LinearLayout.LayoutParams pp=new LinearLayout.LayoutParams(-1,dp(5));pp.topMargin=dp(7);card.addView(progress,pp);progress.setVisibility(View.GONE);
        install.setOnClickListener(v->startDownload(a,install,progress));info.setOnClickListener(v->showInfo(a));
        icon.setOnClickListener(v->{long now=System.currentTimeMillis();Object old=icon.getTag();long last=old instanceof Long?(Long)old:0;if(now-last<360)showPhoto(a);icon.setTag(now);});
        return card;
    }
    private boolean isInstalled(AppItem a){
        if(a.packageName!=null&&!a.packageName.trim().isEmpty()
                &&installedLabels.contains("pkg:"+normalize(a.packageName)))return true;
        String target=normalize(a.name);
        if(target.length()<3)return false;
        for(String value:installedLabels){
            if(value.startsWith("pkg:"))continue;
            if(target.equals(value)||target.startsWith(value)||value.startsWith(target))return true;
            String rawName=a.name==null?"":a.name.trim();
            int split=rawName.indexOf(' ');
            if(split>2){
                String brand=normalize(rawName.substring(0,split));
                if(brand.length()>=4&&(value.equals(brand)||value.startsWith(brand)||brand.startsWith(value)))return true;
            }
        }
        return false;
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
                    if(info.packageName!=null)found.add("pkg:"+normalize(info.packageName));
                    if(info.applicationInfo!=null){
                        try{String label=normalize(info.applicationInfo.loadLabel(pm).toString());if(!label.isEmpty())found.add(label);}
                        catch(Exception ignored){}
                    }
                }
            }catch(Exception ignored){}
            try{
                for(android.content.pm.ApplicationInfo info:pm.getInstalledApplications(0)){
                    if(info.packageName!=null)found.add("pkg:"+normalize(info.packageName));
                    try{String label=normalize(info.loadLabel(pm).toString());if(!label.isEmpty())found.add(label);}
                    catch(Exception ignored){}
                }
            }catch(Exception ignored){}
            for(AppItem app:catalogSnapshot){
                if(app.packageName==null||app.packageName.trim().isEmpty())continue;
                try{pm.getPackageInfo(app.packageName.trim(),0);found.add("pkg:"+normalize(app.packageName));}
                catch(Exception ignored){}
            }
            installedLabels=java.util.Collections.unmodifiableSet(found);
            runOnUiThread(()->{
                installedScanRunning=false;
                if(!isFinishing()){
                    render();
                    if(installedRescanRequested){installedRescanRequested=false;refreshInstalledApps();}
                }
            });
        });
    }
    private String normalize(String value){return value==null?"":value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]","");}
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
    private void startDownload(AppItem a,Button button,ProgressBar progress){long old=prefs.getLong("dl."+a.id,-1);if(old>0){DownloadManager.Query q=new DownloadManager.Query().setFilterById(old);android.database.Cursor c=dm.query(q);boolean ready=false;if(c!=null){if(c.moveToFirst()){int s=c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));ready=s==DownloadManager.STATUS_SUCCESSFUL;}c.close();}if(ready){openInstaller(old);return;}}
        try{Uri uri=Uri.parse(STORAGE+a.id+"?kind=apk");DownloadManager.Request req=new DownloadManager.Request(uri);req.setTitle("Descargando "+a.name);req.setDescription("knmollpy · Catálogo de aplicaciones");req.setMimeType("application/vnd.android.package-archive");req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);req.setAllowedOverMetered(true);String file="knmollpy_"+a.name.replaceAll("[^A-Za-z0-9._-]","_")+".apk";if(Build.VERSION.SDK_INT>=29)req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,file);else req.setDestinationInExternalFilesDir(this,Environment.DIRECTORY_DOWNLOADS,file);long id=dm.enqueue(req);prefs.edit().putLong("dl."+a.id,id).apply();button.setText("0%");progress.setVisibility(View.VISIBLE);pollDownload(id,button,progress);}catch(Exception e){Toast.makeText(this,"No se pudo iniciar la descarga",Toast.LENGTH_LONG).show();}}
    private void pollDownload(long id,Button button,ProgressBar progress){handler.post(new Runnable(){public void run(){DownloadManager.Query q=new DownloadManager.Query().setFilterById(id);android.database.Cursor c=dm.query(q);if(c==null)return;try{if(!c.moveToFirst())return;int status=c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));long got=c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)),total=c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));if(status==DownloadManager.STATUS_SUCCESSFUL){progress.setProgress(100);button.setText("Instalar");openInstaller(id);return;}if(status==DownloadManager.STATUS_FAILED){button.setText("Reintentar");Toast.makeText(MainActivity.this,"Falló la descarga",Toast.LENGTH_SHORT).show();return;}int pct=total>0?(int)(got*100/total):0;progress.setVisibility(View.VISIBLE);progress.setProgress(pct);button.setText(pct+"%");handler.postDelayed(this,650);}finally{c.close();}}});}
    private void openInstaller(long id){try{Uri uri=dm.getUriForDownloadedFile(id);if(uri==null)return;if(Build.VERSION.SDK_INT>=26&&!getPackageManager().canRequestPackageInstalls()){startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())));Toast.makeText(this,"Permití instalar aplicaciones y volvé a tocar Instalar",Toast.LENGTH_LONG).show();return;}Intent i=new Intent(Intent.ACTION_VIEW);i.setDataAndType(uri,"application/vnd.android.package-archive");i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivity(i);}catch(Exception e){Toast.makeText(this,"No se pudo abrir el instalador de Android",Toast.LENGTH_LONG).show();}}
    private final Runnable refreshLoop=new Runnable(){public void run(){loadCatalog();handler.postDelayed(this,12000);}};
    private final Runnable installedLoop=new Runnable(){public void run(){refreshInstalledApps();handler.postDelayed(this,30000);}};
    @Override protected void onResume(){super.onResume();if(cardsContainer!=null)refreshInstalledApps();}
    @Override public void onDestroy(){handler.removeCallbacksAndMessages(null);if(bulletinAnimator!=null)bulletinAnimator.cancel();io.shutdownNow();super.onDestroy();}
}