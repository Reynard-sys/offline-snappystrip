pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io")
        maven("https://repository.liferay.com/nexus/content/repositories/public/")
        maven("https://raw.githubusercontent.com/saki4510t/libcommon/master/repository/")
    }
}

rootProject.name = "SnappyStripAndroidWrapper"
include(":app")
