package com.homecare.admin;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;

@CapacitorPlugin(name = "FirebaseStatus")
public class FirebaseStatusPlugin extends Plugin {

    @PluginMethod
    public void isConfigured(PluginCall call) {
        boolean configured = false;
        try {
            Context ctx = getContext();
            int googleAppIdRes = ctx.getResources().getIdentifier(
                "google_app_id",
                "string",
                ctx.getPackageName()
            );
            if (googleAppIdRes != 0) {
                Class<?> firebaseAppClass = Class.forName("com.google.firebase.FirebaseApp");
                Object appsObj = firebaseAppClass
                    .getMethod("getApps", Context.class)
                    .invoke(null, ctx);
                if (appsObj instanceof List<?>) {
                    configured = !((List<?>) appsObj).isEmpty();
                }
            }
        } catch (Throwable ignored) {
            configured = false;
        }

        JSObject result = new JSObject();
        result.put("configured", configured);
        call.resolve(result);
    }
}
