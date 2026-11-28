const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY || process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || "AIzaSyCu1NMEsMIIiY1LoOKlzrSovS-r4jTWWFY";

export default {
  expo: {
    name: "ORVA",
    slug: "tec360-seguridad",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "tec360",
    userInterfaceStyle: "automatic",
    newArchEnabled: false,
    ios: {
      supportsTablet: false,
      bundleIdentifier: "com.tec360.seguridad",
      config: {
        googleMapsApiKey: GOOGLE_MAPS_API_KEY,
      },
    },
    android: {
      package: "com.tec360.seguridad",
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON || "./google-services.json",
      adaptiveIcon: {
        backgroundColor: "#0B0B0D",
        foregroundImage: "./assets/images/android-icon-foreground.png",
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png",
      },
      edgeToEdgeEnabled: true,
      config: {
        googleMaps: {
          apiKey: GOOGLE_MAPS_API_KEY,
        },
      },
      permissions: [
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.CAMERA",
      ],
    },
    web: {
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "@react-native-firebase/app",
      "@react-native-firebase/auth",
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#D8DEE9",
          dark: {
            image: "./assets/images/splash-icon-dark.png",
            backgroundColor: "#0B0B0D",
          },
        },
      ],
      "expo-secure-store",
      [
        "expo-location",
        {
          locationAlwaysAndWhenInUsePermission:
            "ORVA necesita acceso a tu ubicación para mostrar técnicos certificados cercanos y realizar tracking en vivo.",
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission:
            "ORVA necesita acceso a tus fotos para subir evidencias de servicio.",
          cameraPermission:
            "ORVA necesita acceso a tu cámara para tomar fotos de evidencia.",
        },
      ],
      "expo-font",
      "expo-web-browser",
      "expo-image",
      "expo-status-bar",
      [
        "react-native-maps",
        {
          "androidGoogleMapsApiKey": GOOGLE_MAPS_API_KEY,
          "iosGoogleMapsApiKey": GOOGLE_MAPS_API_KEY,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      router: {},
      eas: {
        projectId: "337df422-89e1-4aa7-8ef4-63e8606cf70c",
      },
    },
    runtimeVersion: {
      policy: "appVersion",
    },
    updates: {
      url: "https://u.expo.dev/337df422-89e1-4aa7-8ef4-63e8606cf70c",
    },
  },
};
