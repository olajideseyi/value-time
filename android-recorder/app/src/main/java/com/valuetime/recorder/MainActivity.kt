package com.valuetime.recorder

import android.app.Activity
import android.app.AlertDialog
import android.content.BroadcastReceiver
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.text.InputType
import android.widget.ScrollView
import android.widget.TextView
import java.text.DateFormat
import java.util.Date

class MainActivity : Activity() {
    private lateinit var statusText: TextView
    private lateinit var startButton: Button
    private lateinit var stopButton: Button
    private lateinit var recordingsList: LinearLayout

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
                    refreshRecordings()
                }
                ScreenCaptureService.STATUS_ERROR -> {
                    statusText.text = intent.getStringExtra(ScreenCaptureService.EXTRA_MESSAGE)
                        ?: "Recording could not start. Please try again."
                    startButton.isEnabled = true
                    stopButton.isEnabled = false
                    refreshRecordings()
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
        refreshRecordings()
    }

    override fun onResume() {
        super.onResume()
        if (::recordingsList.isInitialized) refreshRecordings()
    }

    private fun buildScreen() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(22, 24, 22, 18)
        }

        val heading = TextView(this).apply {
            text = "Value Time Recorder"
            textSize = 25f
            setTextColor(0xFF172554.toInt())
            gravity = Gravity.CENTER
        }
        val description = TextView(this).apply {
            text = "Record your Android screen with the system permission prompt. Recording is always user-started and visible."
            textSize = 14f
            gravity = Gravity.CENTER
            setPadding(0, 12, 0, 16)
        }
        statusText = TextView(this).apply {
            text = "Ready. Choose Start when you are ready to record."
            textSize = 14f
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 12)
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

        val libraryHeading = TextView(this).apply {
            text = "Your recordings"
            textSize = 19f
            setTextColor(0xFF172554.toInt())
            setPadding(0, 22, 0, 8)
        }
        val refreshButton = Button(this).apply {
            text = "Refresh library"
            setOnClickListener { refreshRecordings() }
        }
        recordingsList = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        val scroll = ScrollView(this).apply {
            addView(recordingsList)
        }

        root.addView(heading)
        root.addView(description)
        root.addView(statusText)
        root.addView(startButton)
        root.addView(stopButton)
        root.addView(libraryHeading)
        root.addView(refreshButton)
        root.addView(scroll, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ))
        setContentView(root)
    }

    private fun refreshRecordings() {
        if (!::recordingsList.isInitialized) return
        recordingsList.removeAllViews()
        val collection = MediaStore.Video.Media.EXTERNAL_CONTENT_URI
        val projection = arrayOf(
            MediaStore.Video.Media._ID,
            MediaStore.Video.Media.DISPLAY_NAME,
            MediaStore.Video.Media.DATE_ADDED,
            MediaStore.Video.Media.SIZE
        )
        val selection = "${MediaStore.Video.Media.RELATIVE_PATH} = ?"
        val selectionArgs = arrayOf("Movies/Value Time/")
        val sortOrder = "${MediaStore.Video.Media.DATE_ADDED} DESC"

        try {
            contentResolver.query(collection, projection, selection, selectionArgs, sortOrder)?.use { cursor ->
                val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Video.Media._ID)
                val nameColumn = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.DISPLAY_NAME)
                val dateColumn = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.DATE_ADDED)
                val sizeColumn = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.SIZE)
                var count = 0
                while (cursor.moveToNext() && count < 50) {
                    val id = cursor.getLong(idColumn)
                    val name = cursor.getString(nameColumn) ?: "Screen recording"
                    val date = cursor.getLong(dateColumn) * 1000L
                    val size = cursor.getLong(sizeColumn)
                    val uri = ContentUris.withAppendedId(collection, id)
                    addRecordingRow(uri, name, date, size)
                    count++
                }
                if (count == 0) showEmptyLibrary()
            } ?: showEmptyLibrary()
        } catch (_: Exception) {
            showEmptyLibrary("Could not read the recording library on this device.")
        }
    }

    private fun addRecordingRow(uri: Uri, name: String, date: Long, size: Long) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(12, 12, 12, 12)
            setBackgroundColor(0xFFF1F5F9.toInt())
        }
        val title = TextView(this).apply {
            text = name
            textSize = 15f
            setTextColor(0xFF0F172A.toInt())
        }
        val details = TextView(this).apply {
            val readableSize = if (size >= 1024L * 1024L) {
                String.format("%.1f MB", size / (1024f * 1024f))
            } else {
                String.format("%.0f KB", size / 1024f)
            }
            text = "${DateFormat.getDateTimeInstance().format(Date(date))} • $readableSize"
            textSize = 12f
            setTextColor(0xFF475569.toInt())
        }
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val play = Button(this).apply {
            text = "Play"
            setOnClickListener {
                val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, "video/mp4")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                try {
                    startActivity(viewIntent)
                } catch (_: Exception) {
                    statusText.text = "No compatible video player was found."
                }
            }
        }
        val share = Button(this).apply {
            text = "Share / import"
            setOnClickListener {
                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "video/mp4"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivity(Intent.createChooser(shareIntent, "Share Value Time recording"))
            }
        }
        actions.addView(play)
        actions.addView(share)

        val management = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val rename = Button(this).apply {
            text = "Rename"
            setOnClickListener { showRenameDialog(uri, name) }
        }
        val delete = Button(this).apply {
            text = "Delete"
            setOnClickListener { confirmDelete(uri, name) }
        }
        management.addView(rename)
        management.addView(delete)

        row.addView(title)
        row.addView(details)
        row.addView(actions)
        row.addView(management)
        recordingsList.addView(row)
        val divider = View(this).apply { setBackgroundColor(0xFFE2E8F0.toInt()) }
        recordingsList.addView(divider, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 1
        ))
    }

    private fun showRenameDialog(uri: Uri, currentName: String) {
        val input = EditText(this).apply {
            setText(currentName.removeSuffix(".mp4"))
            setSelection(text.length)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            hint = "Recording name"
        }
        AlertDialog.Builder(this)
            .setTitle("Rename recording")
            .setMessage("Choose a name for this recording. The video itself will not be changed.")
            .setView(input)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val cleaned = input.text.toString()
                    .trim()
                    .replace(Regex("[\\\\/:*?\\"<>|]"), "_")
                    .take(80)
                if (cleaned.isBlank()) {
                    statusText.text = "Enter a valid recording name."
                    return@setPositiveButton
                }
                val newName = if (cleaned.endsWith(".mp4", ignoreCase = true)) cleaned else "$cleaned.mp4"
                try {
                    val values = android.content.ContentValues().apply {
                        put(MediaStore.Video.Media.DISPLAY_NAME, newName)
                    }
                    val updated = contentResolver.update(uri, values, null, null)
                    statusText.text = if (updated > 0) "Recording renamed." else "The recording could not be renamed."
                    refreshRecordings()
                } catch (_: Exception) {
                    statusText.text = "Could not rename this recording on the device."
                }
            }
            .show()
    }

    private fun confirmDelete(uri: Uri, name: String) {
        AlertDialog.Builder(this)
            .setTitle("Delete recording?")
            .setMessage("“$name” will be permanently removed from this device. This cannot be undone.")
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Delete") { _, _ ->
                try {
                    val deleted = contentResolver.delete(uri, null, null)
                    statusText.text = if (deleted > 0) "Recording deleted from this device." else "The recording could not be deleted."
                    refreshRecordings()
                } catch (_: Exception) {
                    statusText.text = "Could not delete this recording on the device."
                }
            }
            .show()
    }

    private fun showEmptyLibrary(message: String = "No recordings yet. Your saved screen recordings will appear here.") {
        recordingsList.removeAllViews()
        recordingsList.addView(TextView(this).apply {
            text = message
            textSize = 14f
            setPadding(4, 16, 4, 16)
            setTextColor(0xFF64748B.toInt())
        })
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
