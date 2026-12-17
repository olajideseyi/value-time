package com.valuetime.recorder

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    private lateinit var statusText: TextView
    private lateinit var startButton: Button
    private lateinit var stopButton: Button

    private val statusReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.getStringExtra(ScreenCaptureService.EXTRA_STATUS)) {
                ScreenCaptureService.STATUS_RECORDING -> {
                    statusText.text = "Recording is active. Android shows a system recording indicator."
                    startButton.isEnabled = false
                    stopButton.isEnabled = true
                }
                ScreenCaptureService.STATUS_SAVED -> {
                    statusText.text = "Recording saved to Movies / Value Time on this device."
                    startButton.isEnabled = true
                    stopButton.isEnabled = false
                }
                ScreenCaptureService.STATUS_ERROR -> {
                    statusText.text = intent.getStringExtra(ScreenCaptureService.EXTRA_MESSAGE)
                        ?: "Recording could not start. Please try again."
                    startButton.isEnabled = true
                    stopButton.isEnabled = false
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        buildScreen()
        val filter = IntentFilter(ScreenCaptureService.ACTION_STATUS)
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(statusReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("DEPRECATION")
            registerReceiver(statusReceiver, filter)
        }
    }

    private fun buildScreen() {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(28, 32, 28, 32)
        }

        val heading = TextView(this).apply {
            text = "Value Time Recorder"
            textSize = 25f
            setTextColor(0xFF172554.toInt())
            gravity = Gravity.CENTER
        }
        val description = TextView(this).apply {
            text = "Record your Android screen with the system permission prompt. Recording is always user-started and visible."
            textSize = 15f
            gravity = Gravity.CENTER
            setPadding(0, 18, 0, 24)
        }
        statusText = TextView(this).apply {
            text = "Ready. Choose Start when you are ready to record."
            textSize = 14f
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 24)
        }
        startButton = Button(this).apply {
            text = "Start screen recording"
            setOnClickListener {
                val manager = getSystemService(MediaProjectionManager::class.java)
                @Suppress("DEPRECATION")
                startActivityForResult(manager.createScreenCaptureIntent(), REQUEST_CAPTURE)
            }
        }
        stopButton = Button(this).apply {
            text = "Stop and save"
            isEnabled = false
            setOnClickListener {
                startService(Intent(this@MainActivity, ScreenCaptureService::class.java).apply {
                    action = ScreenCaptureService.ACTION_STOP
                })
            }
        }

        container.addView(heading)
        container.addView(description)
        container.addView(statusText)
        container.addView(startButton)
        container.addView(stopButton)
        setContentView(container)
    }

    @Deprecated("Uses the Android system screen-capture permission result.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_CAPTURE) return
        if (resultCode != RESULT_OK || data == null) {
            statusText.text = "Screen recording permission was not granted."
            return
        }
        val serviceIntent = Intent(this, ScreenCaptureService::class.java).apply {
            putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, resultCode)
            putExtra(ScreenCaptureService.EXTRA_RESULT_DATA, data)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(serviceIntent)
        } else {
            startService(serviceIntent)
        }
        statusText.text = "Starting screen recording…"
        startButton.isEnabled = false
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(statusReceiver)
        } catch (_: IllegalArgumentException) {
        }
        super.onDestroy()
    }

    companion object {
        private const val REQUEST_CAPTURE = 4101
    }
}
