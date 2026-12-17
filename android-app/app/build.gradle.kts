plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

fun encodeKeyHex(rawKey: String): String {
    if (rawKey.isEmpty()) return ""
    val mask = byteArrayOf(0x4B, 0x19, 0x73.toByte(), 0x5A, 0x2F, 0x6C, 0x3D, 0x41)
    val bytes = rawKey.toByteArray(Charsets.UTF_8)
    val sb = StringBuilder(bytes.size * 2)
    for (i in bytes.indices) {
        val x = (bytes[i].toInt() xor mask[i % mask.size].toInt()) and 0xFF
        sb.append(String.format("%02x", x))
    }
    return sb.toString()
}

val bakedKeyHex = encodeKeyHex((System.getenv("GEMINI_API_KEY") ?: "").trim())

android {
    namespace = "com.englishtrainer.android"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.englishtrainer.android"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "BAKED_KEY_HEX", "\"$bakedKeyHex\"")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
