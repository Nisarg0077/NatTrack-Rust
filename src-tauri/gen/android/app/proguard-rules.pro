# Keep all NetTrack native & JNI-bridged classes and methods
-keep class com.nettrack.app.** { *; }
-keepclassmembers class com.nettrack.app.** { *; }

# Keep Tauri / Wry / Tao Android runtime classes accessed via JNI
-keep class app.tauri.** { *; }
-keepclassmembers class app.tauri.** { *; }
-keep class * extends app.tauri.plugin.Plugin { *; }

# Keep WebView & JavaScript bridge interfaces
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * {
    native <methods>;
}

-dontwarn kotlin.**
-dontwarn kotlinx.**
-dontwarn org.jetbrains.**
