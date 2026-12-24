plugins { id("com.android.application") }

// One version for the computer and the phone.
val ours = providers.fileContents(rootProject.layout.projectDirectory.file("../Cargo.toml")).asText.get().lines().first { it.startsWith("version = ") }.substringAfter('"').substringBefore('"')

android {
    namespace = "com.dotmoon.something"
    compileSdk { version = release(36) { minorApiLevel = 1 } }
    defaultConfig {
        applicationId = "com.dotmoon.something"
        minSdk = 30
        targetSdk = 36
        versionCode = ours.split(".").fold(0) { all, n -> all * 100 + n.toInt() }
        versionName = ours
        buildConfigField("String", "SERVER", "\"https://fylqlenmittrkeksbmyw.supabase.co\"")
        buildConfigField("String", "GIFS", "\"https://api.giphy.com\"")
        buildConfigField("String", "GIPHY_KEY", "\"${providers.environmentVariable("GIPHY_KEY").getOrElse("")}\"")
    }
    signingConfigs {
        // Whoever holds this key can update the app, so it is never in the repository.
        create("ours") {
            providers.environmentVariable("SOMETHING_KEYSTORE").orNull?.let {
                storeFile = file(it)
                storePassword = System.getenv("SOMETHING_KEYSTORE_PASSWORD")
                keyAlias = "something"
                keyPassword = storePassword
            }
        }
    }
    buildTypes {
        // Only test builds can talk to a pretend server.
        debug {
            providers.gradleProperty("server").orNull?.let { buildConfigField("String", "SERVER", "\"$it\""); buildConfigField("String", "GIFS", "\"$it\""); buildConfigField("String", "GIPHY_KEY", "\"test\"") }
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "keep.pro")
            signingConfig = signingConfigs[if (System.getenv("SOMETHING_KEYSTORE") != null) "ours" else "debug"]
        }
    }
    // The pages are the same ones the computer shows.
    sourceSets["main"].assets.directories += "../../ui"
    sourceSets["main"].assets.directories += "../../pages"
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    testOptions { unitTests.isReturnDefaultValues = true }
}

dependencies {
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20260814")
}
